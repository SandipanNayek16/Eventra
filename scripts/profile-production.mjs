import { writeFile, mkdir } from "node:fs/promises";
import { randomUUID } from "node:crypto";

// This harness only runs against production-smoke's disposable loopback server.
// DevTools traces may include local test credentials. Keep raw captures out of git.
async function trace(page, dir, name, run, slow = false) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Performance.enable");
  if (slow) {
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    await cdp.send("Network.enable");
    await cdp.send("Network.emulateNetworkConditions", {
      offline: false,
      latency: 90,
      downloadThroughput: 500000,
      uploadThroughput: 125000,
    });
  }
  await cdp.send("Tracing.start", {
    categories:
      "devtools.timeline,blink.user_timing,v8,loading,gpu,disabled-by-default-devtools.timeline.frame",
    transferMode: "ReturnAsStream",
    streamCompression: "gzip",
  });
  try {
    const result = await run();
    const { metrics } = await cdp.send("Performance.getMetrics");
    const data = {
      ...result,
      metrics: Object.fromEntries(
        metrics
          .filter((x) =>
            /TaskDuration|ScriptDuration|LayoutDuration|RecalcStyleDuration|JSHeapUsedSize|Nodes/.test(
              x.name,
            ),
          )
          .map((x) => [x.name, x.value]),
      ),
    };
    await writeFile(dir + "/" + name + ".json", JSON.stringify(data, null, 2));
    console.log(name, JSON.stringify(data));
  } finally {
    const ended = new Promise((resolve) =>
      cdp.once("Tracing.tracingComplete", resolve),
    );
    await cdp.send("Tracing.end");
    const { stream: handle } = await ended;
    const chunks = [];
    while (true) {
      const { data, base64Encoded, eof } = await cdp.send("IO.read", {
        handle,
      });
      chunks.push(Buffer.from(data, base64Encoded ? "base64" : "utf8"));
      if (eof) break;
    }
    await cdp.send("IO.close", { handle });
    await writeFile(
      dir + "/traces/" + name + ".json.gz",
      Buffer.concat(chunks),
    );
    await cdp.detach();
  }
}

function measure() {
  const sample = (window.perfSample = {
    frames: [],
    cls: 0,
    long: [],
    gl: {},
    worstInteraction: 0,
  });
  for (const type of [
    "layout-shift",
    "largest-contentful-paint",
    "longtask",
    "event",
  ]) {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) {
        if (type === "layout-shift" && !e.hadRecentInput) sample.cls += e.value;
        if (type === "largest-contentful-paint") sample.lcp = e.startTime;
        if (type === "longtask") sample.long.push(e.duration);
        if (type === "event" && e.interactionId)
          sample.worstInteraction = Math.max(
            sample.worstInteraction,
            e.duration,
          );
      }
    }).observe({ type, buffered: true, durationThreshold: 16 });
  }
  if (window.WebGL2RenderingContext) {
    const gl = WebGL2RenderingContext.prototype;
    // Count submitted work in the isolated browser, outside the shipping app.
    const stats = (sample.render = {
      calls: 0,
      triangles: 0,
      peakPixels: 0,
      draws: 0,
      gpuMs: [],
    });
    const clear = gl.clear;
    gl.clear = function (...args) {
      stats.calls = stats.triangles = 0;
      stats.pixels = this.drawingBufferWidth * this.drawingBufferHeight;
      stats.peakPixels = Math.max(stats.peakPixels, stats.pixels);
      return clear.apply(this, args);
    };
    for (const method of ["drawElements", "drawArrays"]) {
      const draw = gl[method];
      gl[method] = function (...args) {
        stats.calls++;
        if (args[0] === this.TRIANGLES)
          stats.triangles += args[method === "drawArrays" ? 2 : 1] / 3;
        stats.maxTriangles = Math.max(stats.maxTriangles || 0, stats.triangles);
        if (stats.timer === undefined)
          stats.timer = !!this.getExtension("EXT_disjoint_timer_query_webgl2");
        // Sparse per-draw samples. Never synchronously wait for the GPU.
        const ext =
          ++stats.draws % 37 === 0 &&
          stats.timer &&
          this.getExtension("EXT_disjoint_timer_query_webgl2");
        if (!ext) return draw.apply(this, args);
        const query = this.createQuery();
        this.beginQuery(ext.TIME_ELAPSED_EXT, query);
        draw.apply(this, args);
        this.endQuery(ext.TIME_ELAPSED_EXT);
        const poll = () => {
          if (this.isContextLost()) return;
          if (!this.getQueryParameter(query, this.QUERY_RESULT_AVAILABLE))
            return requestAnimationFrame(poll);
          if (!this.getParameter(ext.GPU_DISJOINT_EXT))
            stats.gpuMs.push(
              this.getQueryParameter(query, this.QUERY_RESULT) / 1e6,
            );
          this.deleteQuery(query);
        };
        requestAnimationFrame(poll);
      };
    }
    for (const fn of [
      "createProgram",
      "deleteProgram",
      "createBuffer",
      "deleteBuffer",
      "createTexture",
      "deleteTexture",
      "texImage2D",
      "compileShader",
      "linkProgram",
    ]) {
      const call = gl[fn];
      gl[fn] = function (...args) {
        const start = performance.now();
        const result = call.apply(this, args);
        const stat = (sample.gl[fn] ??= { calls: 0, ms: 0 });
        stat.calls++;
        stat.ms += performance.now() - start;
        return result;
      };
    }
  }
  let previous;
  function frame(now) {
    if (previous) sample.frames.push(now - previous);
    previous = now;
    if (!sample.enter && document.querySelector(".brand-opening:not([hidden])"))
      sample.enter = now;
    if (
      sample.enter &&
      !sample.exit &&
      !document.querySelector(".brand-opening:not([hidden])")
    )
      sample.exit = now;
    if (
      !sample.scene &&
      document.documentElement.dataset.eventraHeroSceneState === "ready"
    )
      sample.scene = now;
    if (now < 60000) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

function summary() {
  const { frames, long, ...data } = window.perfSample;
  const sorted = frames.toSorted((a, b) => a - b);
  const resources = performance.getEntriesByType("resource");
  return {
    ...data,
    frames: frames.length,
    median: sorted[Math.floor(sorted.length * 0.5)],
    p90: sorted[Math.floor(sorted.length * 0.9)],
    p99: sorted[Math.floor(sorted.length * 0.99)],
    p95: sorted[Math.floor(sorted.length * 0.95)],
    over25: frames.filter((x) => x > 25).length,
    longCount: long.length,
    longMs: long.reduce((a, b) => a + b, 0),
    fcp: performance.getEntriesByName("first-contentful-paint")[0]?.startTime,
    js: resources
      .filter((r) => r.name.includes(".js"))
      .reduce((a, r) => a + r.transferSize, 0),
    decodedRGBA: [...document.images].reduce(
      (sum, img) => sum + img.naturalWidth * img.naturalHeight * 4,
      0,
    ),
    marks: performance
      .getEntriesByType("mark")
      .filter((e) => e.name.startsWith("eventra:"))
      .map((e) => [e.name, e.startTime]),
    quality: document.querySelector(".hero-scene-canvas")?.dataset.quality,
    heroState: document.documentElement.dataset.eventraHeroSceneState,
  };
}

async function morph(page) {
  await page.mouse.move(920, 380);
  await page.mouse.move(1170, 480, { steps: 24 });
  await page.mouse.move(15, 40, { steps: 10 });
  await page.evaluate(async () => {
    const scale = document.querySelector(".hero-reel") ? 0.95 / 0.34 : 1;
    for (const end of [0.35, 0, 0.29, 0.08, 0.35, 0]) {
      const start = scrollY;
      const steps = end === 0.29 || end === 0.08 ? 6 : 28;
      for (let n = 1; n <= steps; n++) {
        await new Promise((resolve) => requestAnimationFrame(resolve));
        window.scrollTo({
          top: start + ((innerHeight * end * scale - start) * n) / steps,
          behavior: "instant",
        });
      }
    }
  });
  await page.waitForTimeout(500);
}

export async function profile({
  browser,
  origin,
  email,
  password,
  eventId,
  slug,
  output,
}) {
  const viewport = { width: 1440, height: 900 };
  console.log("Performance evidence", output, browser.version());
  await mkdir(output + "/traces", { recursive: true });
  const appOnly = process.env.PROFILE_APP_ONLY === "1";
  for (const slow of appOnly ? [] : [false, true]) {
    const context = await browser.newContext({ viewport });
    const page = await context.newPage();
    await page.addInitScript(measure);
    const load = async () => {
      await page.goto(origin, { waitUntil: "domcontentloaded" });
      await page.waitForFunction(
        () =>
          ["ready", "fallback"].includes(document.documentElement.dataset.eventraHeroSceneState) &&
          !document.querySelector(".brand-opening"),
      );
      await page.waitForTimeout(600);
      return page.evaluate(summary);
    };
    await trace(page, output, slow ? "slow" : "cold", load, slow);
    if (!slow) {
      await trace(page, output, "warm", load);
      await trace(page, output, "morph", async () => {
        await page.evaluate(() => {
          window.perfSample.frames = [];
          window.perfSample.long = [];
        });
        await morph(page);
        return page.evaluate(summary);
      });
      await trace(page, output, "hover", async () => {
        await page.mouse.move(1070, 410);
        await page.waitForTimeout(1000);
        await page.evaluate(() => {
          window.perfSample.frames = [];
          window.perfSample.long = [];
        });
        await page.waitForTimeout(1100);
        return page.evaluate(summary);
      });
      await trace(page, output, "navigation", async () => {
        for (let n = 0; n < 3; n++) {
          await page.locator(".nav-signin").evaluate((link) => link.click());
          await page.waitForURL("**/login");
          if (n === 2) break;
          await page.goBack();
          await page.waitForFunction(
            () =>
              ["ready", "fallback"].includes(document.documentElement.dataset.eventraHeroSceneState),
          );
        }
        return page.evaluate(summary);
      });
    }
    await context.close();
  }
  for (const mobile of appOnly ? [] : [false, true]) {
    const size = mobile ? { width: 390, height: 844 } : viewport;
    const context = await browser.newContext({
      viewport: size,
      recordVideo: { dir: output, size },
    });
    const page = await context.newPage();
    await page.goto(origin, { waitUntil: "domcontentloaded" });
    await page.waitForFunction(
      () =>
        ["fallback", "ready"].includes(
          document.documentElement.dataset.eventraHeroSceneState,
        ) && !document.querySelector(".brand-opening"),
    );
    await page.waitForTimeout(650);
    await page.screenshot({
      path: output + (mobile ? "/mobile.png" : "/desktop.png"),
    });
    await morph(page);
    if (!mobile) {
      await page.locator(".nav-signin").evaluate((link) => link.click());
      await page.waitForURL("**/login");
    }
    await context.close();
    await page
      .video()
      .saveAs(output + (mobile ? "/mobile.webm" : "/opening-morph.webm"));
    await page.video().delete();
  }
  const context = await browser.newContext({
    viewport,
    extraHTTPHeaders: { "x-real-ip": "127.0.0.1" },
    recordVideo: { dir: output, size: viewport },
  });
  const page = await context.newPage();
  await page.addInitScript(measure);
  await page.goto(origin + "/login");
  await page.locator('input[type="email"]').fill(email);
  await page.locator('input[type="password"]').fill(password);
  await trace(page, output, "workspace", async () => {
    await page
      .locator("form button[type=submit],form button:not([type])")
      .last()
      .click();
    await Promise.race([
      page.waitForURL("**/dashboard"),
      page
        .locator(".error")
        .waitFor()
        .then(async () => {
          throw Error(await page.locator(".error").innerText());
        }),
    ]);
    await page.waitForTimeout(750);
    await page.goto(origin + "/events/" + eventId);
    await page.getByRole("tab", { name: "Page design" }).click();
    for (const mode of ["Mobile", "Tablet", "Desktop"])
      await page.getByRole("button", { name: mode + " viewport" }).click();
    return page.evaluate(summary);
  });
  async function sampleAction(name, action) {
    await trace(page, output, name, async () => {
      await page.evaluate(() => { window.perfSample.frames = []; window.perfSample.long = []; });
      const start = Date.now();
      await action();
      await page.waitForTimeout(500);
      return { elapsedMs: Date.now() - start, ...await page.evaluate(summary) };
    });
  }
  await sampleAction("workspace-dashboard", async () => {
    await page.goto(origin + "/dashboard", { waitUntil: "domcontentloaded" });
    await page.getByRole("heading", { name: "Make it a moment." }).waitFor();
  });
  await sampleAction("workspace-palette", async () => {
    await page.keyboard.press("Control+k");
    await page.getByPlaceholder("Search events or pages…").fill("Test");
    await page.waitForTimeout(400);
    await page.keyboard.press("Escape");
  });
  await sampleAction("workspace-chart", async () => {
    await page.getByRole("button", { name: "7D", exact: true }).click();
    await page.waitForTimeout(350);
  });
  await sampleAction("workspace-calendar", async () => {
    await page.goto(origin + "/calendar");
    await page.getByRole("button", { name: "Next month" }).click();
    await page.getByRole("button", { name: "Week", exact: true }).click();
    await page.getByRole("button", { name: "Next week" }).click();
  });
  await sampleAction("workspace-builder", async () => {
    await page.goto(origin + "/events/" + eventId);
    await page.getByRole("tab", { name: "Page design" }).click();
    await page.getByRole("button", { name: "Mobile viewport" }).click();
    await page.getByRole("button", { name: "Desktop viewport" }).click();
  });
  const mobileContext = await browser.newContext({
    viewport: { width: 390, height: 844 }, storageState: await context.storageState(),
  });
  const mobilePage = await mobileContext.newPage();
  await mobilePage.addInitScript(measure);
  await trace(mobilePage, output, "workspace-mobile", async () => {
    await mobilePage.goto(origin + "/dashboard");
    await mobilePage.getByRole("heading", { name: "Make it a moment." }).waitFor();
    await mobilePage.getByRole("button", { name: "Open workspace menu" }).click();
    await mobilePage.getByRole("button", { name: "Close workspace menu" }).click();
    await mobilePage.waitForTimeout(500);
    return mobilePage.evaluate(summary);
  });
  await mobileContext.close();
  await context.close();
  await page.video().saveAs(output + "/workspace.webm");
  await page.video().delete();
  const guest = await browser.newPage({
    viewport,
    extraHTTPHeaders: { "x-real-ip": "127.0.0.1" },
  });
  await guest.addInitScript(measure);
  await trace(guest, output, "registration", async () => {
    await guest.goto(origin + "/event/" + slug);
    await guest.locator(".public-form input").first().fill("Test Guest");
    await guest
      .locator('.public-form input[type="email"]')
      .fill(randomUUID() + "@example.test");
    await guest
      .getByRole("button", { name: "Complete free registration" })
      .click();
    await guest.getByRole("link", { name: "Download ticket" }).waitFor();
    return guest.evaluate(summary);
  });
  await guest.close();
}
