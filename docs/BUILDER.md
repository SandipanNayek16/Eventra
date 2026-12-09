# Event page and form builder

The event editor provides two coordinated workspaces: **Page design** and **Registration form**. Each uses a three-panel structure, canvas, and property inspector on desktop. On narrow screens, the structure, canvas, and properties become selectable panels so controls remain usable without horizontal scrolling.

## Page design

- Choose Editorial, Poster, or Minimal. Each template has its own composition and visual treatment while exposing the same editable content.
- Add, remove, rename, and reorder the predefined About, Schedule, Speakers, Sponsors, Venue, FAQ, and Contact sections. Additional custom text sections can be inserted.
- Edit section copy, headline, highlights, and accent color in the inspector.
- Inspect desktop, tablet, and mobile preview widths. Drag sections or use the labeled up/down controls.

## Registration form

The field palette supports short text, long text, email, phone, number, dropdown, single choice, multiple choice, and date. Questions can be reordered, duplicated, labeled, switched to another response type, configured with options, and marked required. Publishing feedback identifies missing essentials and invalid choice fields.

## Editing and publishing

Changes enter bounded undo/redo history and recover from a seven-day, same-tab session draft scoped to the organization and event. Saving persists the event through the existing API; publishing saves pending editor state before publishing. The canvas, private preview, and public event page all render through `EventLandingRenderer`. Public and preview registration controls use `EventRegistrationFields`.

Submitted answers keep their label and value snapshots. Editing a question later does not relabel previously submitted responses.

The builder uses native drag-and-drop plus keyboard reorder buttons. Motion is limited to short feedback transitions and follows the reduced-motion preference.
