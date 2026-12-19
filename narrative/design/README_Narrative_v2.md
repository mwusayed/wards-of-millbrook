# Wards of Millbrook: Narrative Development Package v2

Prepared 3 December 2026 for Mir Waiz Usayed.

The editable Story and Quest Bible covers all nine requested games at main-arc level, with curated side/interwoven examples and explicit version distinctions. It contains 60 original proposed Millbrook quests and 196 observable objective entries. It is approximately 23,647 words. The separate prompts file contains N00–N11 plus a common contract.

Start with the Word bible. Use the JSON as the structured card source, the CSV for planning, and N00 to bind proposals to the actual game. No game code or live project was changed. No skill was installed. No current game build was playtested in this documentation pass.

Files:
- Millbrook_Story_Quest_Bible_v2.docx: editable research and design document.
- Millbrook_Story_Quest_Bible_v2.md: copyable full text.
- Millbrook_Narrative_Prompts_v2.md: twelve staged writing/build prompts.
- Millbrook_Quest_Catalogue_v2.json and .csv: all sixty original quest cards.
- Millbrook_Narrative_Research_Sources_v2.csv: forty sources with evidence limits.
- Narrative_Research_Coverage_v2.csv: nine-title coverage map.
- validate_narrative_catalogue.py: non-mutating authoring validator.
- Catalogue_Validation_v2.json: actual catalogue-structure result.

Run the validator with Python 3: python validate_narrative_catalogue.py Millbrook_Quest_Catalogue_v2.json Millbrook_Narrative_Research_Sources_v2.csv

Important scope: this is not a complete census or retelling of every side quest in the reference games. The new Millbrook stories are original design proposals, not renamed source plots. Fees, regional cast bindings, scene anchors and runtime state must be resolved against the real project. Preserve every project and all base saves. Publication requires a separate explicit instruction.
