# ScenePlotter

**ScenePlotter** (ProStage Plotter) is a web-based technical drawing tool designed for live sound engineers, stage managers, and event technicians. It allows users to create precise stage plots, manage equipment placement, and visualize complex cabling systems (XLR, Jack, Power, RJ45/AES, DMX) with real-world scale accuracy.

**[Open Here](https://timotheedvt.github.io/ScenePlotter/)**

## Key Features

- **Scalable Stage Canvas**: Define custom stage dimensions and grid cell size in centimeters, change the background color, and work on a grid-snapped interface.
- **Rich Asset Library**: Includes a variety of instruments (Drums, Guitars, Bass, Piano, Trumpet, Violin), microphones (SM58, SM57), audio gear (DL32, M32R, DBR10, D.I. boxes, multicore), power distribution and lighting (LED bars, spots, DMX interface).
- **Advanced Cabling System**:
  - Visual distinction between signal types (XLR, Jack, Electricity, RJ45/AES, DMX), with customizable colors.
  - Orthogonal or direct routing modes, with editable path points.
  - Automatic total length calculation for each cable.
  - Realistic stock lengths per cable type: cables longer than the longest available stock cable are drawn dashed and flagged.
  - Interactive anchor points for inputs and outputs on every piece of gear; the number of connections per gear is editable.
  - Clear feedback when a connection is refused (wrong cable type, connector already used, input to input...).
- **Note System**: Add text annotations to specify stage requirements.
- **Layer Visibility**: Show or hide cables and each category of gear independently.
- **Undo / Redo**: Every change to the stage can be undone and redone.
- **Copy / Paste**: Pasted items keep their layout and the cables between them.
- **Project Management**:
  - Save and load your projects using the `.stage` file format (stage settings and cable colors included).
  - Export the whole plot as a PNG image for technical riders, independent of the current zoom.
  - Export a gear list (`.txt`) with quantities per category and cables rounded up to the nearest stock length.

## Technical Stack

- **Core**: HTML5, CSS3, JavaScript (ES6), no build step.
- **Graphics**: [Konva.js](https://konva.org/) for 2D canvas manipulation and PNG export.

## Getting Started

1. Open `index.html` in any modern web browser.
2. Set your stage dimensions in the right sidebar.
3. Add assets from the left library to the stage.
4. **To Create a Cable**: Hold `Ctrl` and drag from one anchor point to another.
5. **To Edit a Cable**: Double-click on a cable to create a new path point; right-click a point to remove it; right-click the cable to flip its angle.
6. **To Move an Anchor**: Drag an anchor point along the edge of its gear.

## Mouse Actions

| Action | Effect |
| :--- | :--- |
| **Left Click** | Select |
| **Ctrl + Left Click** | Add to / remove from selection |
| **Drag on empty space** | Box selection |
| **Ctrl + Drag** *from an anchor to another* | Create a cable |
| **Double Click** *on a cable* | Add a path point |
| **Right Click** *on a cable* | Flip the cable angle (orthogonal mode) |
| **Right Click** *on a path point* | Remove the point |
| **Shift + Drag** | Measure distance between two points |
| **Mouse Wheel** | Zoom |
| **Middle Click + Drag** | Pan the view |

## Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| **Ctrl + C / V / X** | Copy, Paste, or Cut the selection |
| **Ctrl + Z** | Undo |
| **Ctrl + Y** / **Ctrl + Shift + Z** | Redo |
| **Ctrl + S** | Save project as `.stage` |
| **Ctrl + A** | Select all elements |
| **Ctrl + E** | Center the stage view |
| **Ctrl + O** | Toggle orthogonal/direct routing mode |
| **Delete** / **Backspace** | Remove the selection |
| **Escape** | Deselect all |

On macOS, `Cmd` works in place of `Ctrl`.

## License

This project is developed by Timothée D. All rights reserved.
