"""Export the existing ticket artwork as independently movable SVG layers."""
from pathlib import Path
import xml.etree.ElementTree as ET

ET.register_namespace("", "http://www.w3.org/2000/svg")
root = ET.parse("public/workspace-ticket.svg").getroot()
children = list(root)
defs = children[0]
layers = {
    "ambient": [node for node in children[1:] if "translate(" not in node.get("transform", "")],
    "back": [node for node in children if node.get("transform", "").startswith("translate(150 94)")],
    "front": [node for node in children if node.get("transform", "").startswith("translate(120 69)")],
}
for name, nodes in layers.items():
    layer = ET.Element(root.tag, root.attrib)
    layer.append(defs)
    layer.extend(nodes)
    Path(f"public/workspace-ticket-{name}.svg").write_text(
        ET.tostring(layer, encoding="unicode"), encoding="utf-8"
    )
