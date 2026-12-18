# Using the board inside Obsidian

Assessment asked for in the spec (FR-027), from research R11 of feature 001 (2026-12-12).


| Option | Offline | One file per ticket | Writes vault | Effort | Notes |
|---|---|---|---|---|---|
| A. Obsidian Bases, Kanban layout | yes | yes | yes (frontmatter) | none | Reported as native in Obsidian 1.14; manual order within a column via the "Bases Kanban Toolbox" plugin. Not confirmed in official docs. |
| B. Community plugins (TaskNotes, Simple Kanban, Property Kanban, Base Board) | yes | yes | yes | install | Group by a frontmatter property; drag updates it. No ticket numbering or this create form. |
| C. Open this page in Obsidian's Web viewer core plugin | needs a localhost server | yes | unverified | low | Web viewer opens web links; folder-picker access inside it is undocumented. A server conflicts with "no backend" in spirit. |
| D. Wrap this board as an Obsidian plugin | yes | yes | yes, through Obsidian's vault API | medium | Board UI reused; only the vault module is swapped. Must use raw read/write, not `processFrontMatter`, which re-serializes YAML (R5). |

- **Decision**: Build the browser board as specified. Keep all file access in one module
  (`src/vault.ts`) so option D needs only a second implementation of that module. Because the
  tickets are plain frontmatter grouped by `state`, options A and B work on the same files today
  with no code: try A first before building D.
- **Rationale**: The spec asks for research, not an integration. A and B cost nothing to try and
  may make D unnecessary; C adds a server and an untested permission path.
- **Verify** (by the maintainer, outside this feature): whether Obsidian's native Bases Kanban layout covers
  in-Obsidian use. If D is wanted later, it is a separate feature.
- **Sources**: [Obsidian Web viewer](https://obsidian.md/help/plugins/web-viewer);
  [Base Board](https://community.obsidian.md/plugins/base-board) (mentions the 1.14 native layout);
  [Bases Kanban Toolbox](https://community.obsidian.md/plugins/bases-kanban-toolbox);
  [manual order request](https://forum.obsidian.md/t/bases-kanban-manual-card-ordering-within-a-column-drag-and-drop-persisted-to-a-property/119092);
  [TaskNotes](https://community.obsidian.md/plugins/tasknotes);
  [Simple Kanban](https://community.obsidian.md/plugins/simple-kanban);
  [Property Kanban](https://community.obsidian.md/plugins/property-kanban);
  [Local Web Page Viewer](https://community.obsidian.md/plugins/local-web-page-viewer).

