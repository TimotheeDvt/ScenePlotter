// --- INITIALIZATION ---
document.getElementById('projName').value = genName();
drawGrid();
centerStage();

// --- GRID & CANVAS ---
function drawGrid() {
	gridLayer.destroyChildren();
	const background = new Konva.Rect({
		x: 0, y: 0, width: gridWidth, height: gridHeight,
		fill: canvasBackgroundColor, listening: false, name: 'grid-background'
	});
	gridLayer.add(background);
	if (!showGrid) { gridLayer.draw(); return; }

	for (let i = 0; i <= gridWidth / GRID_CELL_SIZE; i++) {
		gridLayer.add(new Konva.Line({ points: [i * GRID_CELL_SIZE, 0, i * GRID_CELL_SIZE, gridHeight], stroke: '#444', strokeWidth: GRID_CELL_SIZE / 20, listening: false }));
	}
	for (let j = 0; j <= gridHeight / GRID_CELL_SIZE; j++) {
		gridLayer.add(new Konva.Line({ points: [0, j * GRID_CELL_SIZE, gridWidth, j * GRID_CELL_SIZE], stroke: '#444', strokeWidth: GRID_CELL_SIZE / 20, listening: false }));
	}
	gridLayer.draw();
}

function updateCanvasSize(recenter = true) {
	gridWidth = document.getElementById('canvas-width-cm').value * PX_PER_CM;
	gridHeight = document.getElementById('canvas-height-cm').value * PX_PER_CM;
	stage.width(container.offsetWidth); stage.height(container.offsetHeight);
	drawGrid(); updateAllCables();
	if (recenter !== false) centerStage();
}

function centerStage() {
	const paddingFactor = 0.95;
	const scaleX = (container.offsetWidth / gridWidth) * paddingFactor;
	const scaleY = (container.offsetHeight / gridHeight) * paddingFactor;

	const newScale = Math.min(scaleX, scaleY, 1);

	stage.scale({ x: newScale, y: newScale });

	stage.position({
		x: (container.offsetWidth - gridWidth * newScale) / 2,
		y: (container.offsetHeight - gridHeight * newScale) / 2
	});

	stage.batchDraw();
}

// --- SELECTION & UI STATE ---
function selectGear(group, isMulti = false) {
	if (!isMulti) { deselectAll(); selectedGears = [group]; }
	else {
		if (selectedGears.includes(group)) selectedGears = selectedGears.filter(g => g !== group);
		else selectedGears.push(group);
	}
	updateSelectionUI();
}

function selectCable(cableObj) {
	if (selectedCable === cableObj) return;

	deselectAll();
	selectedCable = cableObj;
	cableObj.isSelected = true;
	cableObj.line.strokeWidth(80);
	if (cableObj.handlesGroup) cableObj.handlesGroup.visible(true);

	document.getElementById('canvas-props').style.display = 'none';
	document.getElementById('gear-props').style.display = 'none';
	document.getElementById('cable-props').style.display = 'block';
	document.getElementById('selection-actions').style.display = 'block';
	document.getElementById('prop-title').innerText = "Cable Properties";

	const anc1 = stage.findOne('#' + cableObj.fromId);
	const anc2 = stage.findOne('#' + cableObj.toId);
	[anc1, anc2].forEach(a => {
		if (a) {
			a.visible(true);
			a.opacity(1);
			a.strokeWidth(5);
			a.listening(true);
			if (a.getLayer()) a.getLayer().batchDraw();
		}
	});

	mainLayer.batchDraw();
	updateSelectionUI();
}

function updateSelectionUI() {
	const transformableNodes = selectedGears.filter(node =>
		node.hasName('gear') || node.hasName('free-text')
	);
	tr.nodes(transformableNodes);
	const gearProps = document.getElementById('gear-props');
	const canvasProps = document.getElementById('canvas-props');
	const selectionActions = document.getElementById('selection-actions');
	const textProps = document.getElementById('text-props');
	const cableProps = document.getElementById('cable-props');

	[gearProps, canvasProps, textProps, cableProps, selectionActions].forEach(p => { if (p) p.style.display = 'none'; });

	if (selectedGears.length > 0 || cables.some(c => c.isSelected)) {
		selectionActions.style.display = 'block';
		if (selectedGears.length === 1) {
			if (selectedGears[0].hasName('gear')) {
				const gear = selectedGears[0];
				gearProps.style.display = 'block';
				document.getElementById('prop-title').innerText = "Element Properties";
				document.getElementById('prop-label').value = gear.findOne('Text').text();
				document.getElementById('prop-size-cm').value = (gear.findOne('.icon').width() / PX_PER_CM).toFixed(1);
				refreshFamilyInputs(gear);
			} else if (selectedGears[0].hasName('free-text')) {
				textProps.style.display = 'block';
				document.getElementById('prop-title').innerText = "Free Text Properties";

				const note = selectedGears[0];
				document.getElementById('note-text-input').value = note.text();
				document.getElementById('note-color-picker').value = note.fill();
				document.getElementById('note-size-input').value = note.fontSize();
			}
		} else if (cables.filter(c => c.isSelected).length === 1 && selectedGears.length === 0) {
			const selCable = cables.find(c => c.isSelected);
			cableProps.style.display = 'block';
			document.getElementById('cable-color-picker').value = CABLE_FAMILIES[selCable.family].color;
			selectCable(selCable);
		} else {
			document.getElementById('prop-title').innerText = "Sélection multiple";
		}
	} else { deselectAll(); }
}

function deselectAll() {
	if (selectedCable) {
		const anc1 = stage.findOne('#' + selectedCable.fromId);
		const anc2 = stage.findOne('#' + selectedCable.toId);
		[anc1, anc2].forEach(a => {
			if (a) {
				a.visible(false);
				a.listening(false);
				if (a.getLayer()) a.getLayer().batchDraw();
			}
		});
	}
	tr.nodes([]);
	selectedGears = [];
	selectedCable = null;
	cables.forEach(c => {
		c.isSelected = false;
		c.line.strokeWidth(40);
		if (c.handlesGroup) c.handlesGroup.visible(false);
	});
	document.getElementById('canvas-props').style.display = 'flex';
	document.getElementById('gear-props').style.display = 'none';
	document.getElementById('cable-props').style.display = 'none';
	document.getElementById('text-props').style.display = 'none';
	document.getElementById('selection-actions').style.display = 'none';
	document.getElementById('prop-title').innerText = "Stage properties";
	mainLayer.batchDraw();
	tempLayer.batchDraw();
	showAllAnchors(false);
}

// --- ACTIONS ---
function destroyCable(c) {
	if (c.line) c.line.destroy();
	if (c.label) c.label.destroy();
	if (c.handlesGroup) c.handlesGroup.destroy();
	resetAnchorAfterDelete(c.fromId);
	resetAnchorAfterDelete(c.toId);
}

function executeDelete() {
	// Selected cables first (single selection, box selection or Ctrl+A)
	const cablesToDelete = cables.filter(c => c.isSelected || c === selectedCable);
	cablesToDelete.forEach(destroyCable);
	cables = cables.filter(c => !cablesToDelete.includes(c));
	selectedCable = null;

	if (selectedGears.length > 0) {
		selectedGears.forEach(gear => {
			if (!gear.hasName('gear')) {
				gear.destroy();
				return;
			}

			const anchorIds = gear.find('.anchor').map(a => a.id());

			cables = cables.filter(c => {
				if (anchorIds.includes(c.fromId) || anchorIds.includes(c.toId)) {
					destroyCable(c);
					return false;
				}
				return true;
			});

			gear.destroy();
		});

		selectedGears = [];
		tr.nodes([]);
	}

	mainLayer.batchDraw();
	tempLayer.batchDraw();

	updateSelectionUI();
	saveHistory();
}

function copyGears() {
	if (selectedGears.length === 0) return;
	const items = selectedGears.filter(n => n.hasName('gear') || n.hasName('free-text'));
	if (items.length === 0) return;

	// Positions are stored relative to the top-left item so the layout is kept on paste
	const origin = {
		x: Math.min(...items.map(n => n.x())),
		y: Math.min(...items.map(n => n.y()))
	};

	const copiedGears = items.filter(n => n.hasName('gear'));
	const anchorRef = id => {
		for (let g = 0; g < copiedGears.length; g++) {
			const idx = copiedGears[g].find('.anchor').findIndex(a => a.id() === id);
			if (idx !== -1) return { gear: g, anchor: idx };
		}
		return null;
	};

	clipboard = {
		items: items.map(node => node.hasName('free-text') ? {
			type: 'note',
			dx: node.x() - origin.x,
			dy: node.y() - origin.y,
			text: node.text(),
			color: node.fill(),
			fontSize: node.fontSize(),
			rotation: node.rotation()
		} : {
			type: 'gear',
			dx: node.x() - origin.x,
			dy: node.y() - origin.y,
			src: node.findOne('.icon').image().src,
			label: node.findOne('Text').text(),
			connections: JSON.parse(JSON.stringify(node.connections)),
			width: node.findOne('.icon').width(),
			height: node.findOne('.icon').height(),
			anchors: node.find('.anchor').map(a => ({
				x: a.x(),
				y: a.y(),
				color: a.fill(),
				family: a.family,
				iotype: a.iotype,
				i: a.i
			})),
			rotation: node.rotation(),
			path: node.path,
			assetName: node.assetName
		}),
		// Cables whose both ends are in the copied gears, referenced by gear/anchor index
		cables: cables.map(c => {
			const from = anchorRef(c.fromId);
			const to = anchorRef(c.toId);
			if (!from || !to) return null;
			return {
				from, to,
				orthoInverse: c.orthoInverse,
				midPoints: c.handles.map(h => ({ dx: h.x() - origin.x, dy: h.y() - origin.y }))
			};
		}).filter(Boolean)
	};
}

function pasteGears() {
	if (!clipboard) return;

	const pointer = stage.getRelativePointerPosition() || {
		x: (stage.width() / 2 - stage.x()) / stage.scaleX(),
		y: (stage.height() / 2 - stage.y()) / stage.scaleY()
	};
	const pos = {
		x: Math.round(pointer.x / SNAP_SIZE) * SNAP_SIZE,
		y: Math.round(pointer.y / SNAP_SIZE) * SNAP_SIZE
	};

	const notes = [];
	// One undo step for the whole paste
	withHistoryBatch(() => Promise.all(clipboard.items.map(c => {
		if (c.type === 'note') {
			notes.push(addNewNote(c.text, pos.x + c.dx, pos.y + c.dy, c.color, c.fontSize, false, c.rotation));
			return null;
		}
		return addEquipment(c.src, pos.x + c.dx, pos.y + c.dy, null, c.label, c.connections, c.anchors,
			c.width, c.height, c.rotation, c.path, c.assetName);
	})).then(results => {
		// Keep gear indexes aligned with the clipboard even if an image failed to load
		const gears = results.filter((r, k) => clipboard.items[k].type === 'gear');
		clipboard.cables.forEach(c => {
			const from = gears[c.from.gear]?.find('.anchor')[c.from.anchor];
			const to = gears[c.to.gear]?.find('.anchor')[c.to.anchor];
			if (!from || !to) return;
			createCable(from, to, c.midPoints.map(p => ({ x: pos.x + p.dx, y: pos.y + p.dy })), "", c.orthoInverse);
		});

		deselectAll();
		selectedGears = [...gears.filter(Boolean), ...notes];
		updateSelectionUI();
	}));
}

function cutGears() { copyGears(); executeDelete(); }

function updateIO() {
	selectedGears.filter(n => n.hasName('gear')).forEach(gear => {
		const anchors = gear.find('.anchor');

		if (anchors.length > 0) {
			updateAnchorsPosition(gear);
		} else {
			generateDefaultAnchors(gear, gear.connections);
		}
	});

	updateAllCables();
	mainLayer.batchDraw();
}

// --- BINDINGS ---
document.getElementById('canvas-bg-color').oninput = (e) => { canvasBackgroundColor = e.target.value; drawGrid(); };
document.getElementById('canvas-width-cm').onchange = updateCanvasSize;
document.getElementById('canvas-height-cm').onchange = updateCanvasSize;
document.getElementById('btn-delete').onclick = executeDelete;
document.getElementById('prop-label').oninput = (e) => {
	if (selectedGears.length === 1) {
		const t = selectedGears[0].findOne('Text');
		t.text(e.target.value); t.visible(e.target.value !== "");
		if (selectedGears[0].getLayer()) {
			selectedGears[0].getLayer().batchDraw();
		}
	}
};
document.getElementById('prop-size-cm').oninput = (e) => {
	if (selectedGears.length !== 1) return;
	const val = parseFloat(e.target.value) * PX_PER_CM;
	if (val > 10) {
		const gear = selectedGears[0];
		const img = gear.findOne('.icon'), text = gear.findOne('Text');
		const ratio = img.height() / img.width();
		img.width(val); img.height(val * ratio);
		text.width(val); text.y(val * ratio + 50);
		updateIO();
	}
};
// document.getElementById('cable-label').oninput = (e) => {
// 	if (!selectedCable) return;
// 	if (!selectedCable.label) {
// 		selectedCable.label = new Konva.Text({ fontSize: 11, fill: 'white', fontStyle: 'italic' });
// 		mainLayer.add(selectedCable.label);
// 	}
// 	selectedCable.label.text(e.target.value); selectedCable.redraw();
// };
document.getElementById('cable-color-picker').oninput = (e) => {
	if (!selectedCable) return;
	const newColor = e.target.value;
	const startAnchor = stage.findOne('#' + selectedCable.fromId);
	const family = startAnchor.family;

	CABLE_FAMILIES[family].color = newColor;
	const sidebarInput = document.getElementById('cable-color-' + family);
	if (sidebarInput) sidebarInput.value = newColor;

	cables.forEach(c => {
		const anc = stage.findOne('#' + c.fromId);
		if (anc && anc.family === family) {
			c.line.stroke(newColor);
			c.redraw();
		}
	});
	stage.find('.anchor').forEach(a => {
		if (a.family === family) {
			a.fill(newColor);
		}
	});

	mainLayer.draw();
	const targetGroup = categoryGroups[startAnchor.getLayer().name()];
	if (targetGroup) {
		mainLayer.batchDraw();
	}
};

document.getElementById('note-text-input').oninput = (e) => {
	if (selectedGears.length === 1 && selectedGears[0].hasName('free-text')) {
		const note = selectedGears[0];
		note.text(e.target.value);
		if (note.getLayer()) {
			note.getLayer().batchDraw();
		}
	}
};

document.getElementById('note-color-picker').oninput = (e) => {
	if (selectedGears.length === 1 && selectedGears[0].hasName('free-text')) {
		const note = selectedGears[0];
		note.fill(e.target.value);
		if (note.getLayer()) {
			note.getLayer().batchDraw();
		}
	}
};

document.getElementById('note-size-input').oninput = (e) => {
	if (selectedGears.length === 1 && selectedGears[0].hasName('free-text')) {
		const note = selectedGears[0];
		note.fontSize(parseInt(e.target.value));
		if (note.getLayer()) {
			note.getLayer().batchDraw();
		}
	}
};

// document.getElementById('prop-px-cm').onchange = (e) => {
// 	PX_PER_CM = parseFloat(e.target.value);
// 	updateCanvasSize();
// 	saveHistory();
// };

// document.getElementById('prop-snap-size').onchange = (e) => {
// 	SNAP_SIZE = parseInt(e.target.value);
// 	drawGrid();
// 	saveHistory();
// };

document.getElementById('prop-grid-size').onchange = (e) => {
	GRID_CELL_SIZE = parseInt(e.target.value) * PX_PER_CM;
	drawGrid();
	saveHistory();
};

document.getElementById('cable-color-xlr').oninput = () => {
	changeCableColor('xlr');
};
document.getElementById('cable-color-jack').oninput = () => {
	changeCableColor('jack');
};
document.getElementById('cable-color-elec').oninput = () => {
	changeCableColor('elec');
};
document.getElementById('cable-color-aes').oninput = () => {
	changeCableColor('aes');
};
document.getElementById('cable-color-dmx').oninput = () => {
	changeCableColor('dmx');
};

function changeCableColor(family) {
	const newColor = document.getElementById('cable-color-' + family).value;
	CABLE_FAMILIES[family].color = newColor;

	cables.forEach(c => {
		const anc = stage.findOne('#' + c.fromId);
		if (anc && anc.family === family) {
			c.line.stroke(newColor);
			const en = stage.findOne('#' + c.toId);
			if (en) {
				c.line.strokeLinearGradientColorStops([0, newColor, 1, en.fill()]);
			}
		}
	});
	stage.find('.anchor').forEach(a => {
		if (a.family === family) {
			a.fill(newColor);
		}
	});
	mainLayer.batchDraw();
}

// Inputs update the scene live; one undo step is recorded when the edit is committed
['prop-label', 'prop-size-cm', 'cable-color-picker', 'note-text-input', 'note-color-picker', 'note-size-input',
	'canvas-bg-color', 'canvas-width-cm', 'canvas-height-cm',
	...Object.keys(CABLE_FAMILIES).map(f => 'cable-color-' + f)
].forEach(id => {
	const el = document.getElementById(id);
	if (el) el.addEventListener('change', () => saveHistory());
});

// --- LIBRARY ---
function initCategoryGroups() {
	const categories = [...new Set(SVG_LIBRARY.map(item => item.category || "Notes")), "Notes"];
	categories.forEach(cat => {
		const group = new Konva.Group({ name: cat });
		mainLayer.add(group);
		categoryGroups[cat] = group;
	});
	mainLayer.batchDraw();
}

initCategoryGroups();
refreshGroupToggles();

document.getElementById('projName').value = genName();
if (typeof SVG_LIBRARY !== 'undefined') {
	const lib = document.getElementById('library-container');
	const cats = {};
	SVG_LIBRARY.forEach(f => {
		const cat = (f.category || "Notes").toLowerCase();
		if (!cats[cat]) cats[cat] = [];
		cats[cat].push(f);
	});
	for (let catName in cats) {
		const title = document.createElement('div'); title.className = 'category-title'; title.innerText = catName;
		const grid = document.createElement('div'); grid.className = 'bank-grid';

		if (["electricity", "audio", "lights"].includes(catName.toLowerCase())) {
			title.classList.add('collapsed');
			grid.classList.add('collapsed');
		}

		title.onclick = () => { title.classList.toggle('collapsed'); grid.classList.toggle('collapsed'); };

		cats[catName].forEach(f => {
			const item = document.createElement('div'); item.className = 'bank-item';
			const base64Image = getBase64FromSVGPath(f.path || f);
			const path = base64Image
			item.innerHTML = `<img src="${path}"><span>${f.name || f}</span>`;

			item.onclick = () => {
				const viewCenter = {
					x: container.offsetWidth / 2,
					y: container.offsetHeight / 2
				};

				const transform = stage.getAbsoluteTransform().copy().invert();
				const stagePos = transform.point(viewCenter);
				addEquipment(
					path,
					stagePos.x,
					stagePos.y,
					null,
					"",
					f.connections || {},
					f.anchors || null,
					(f.width ?? 80) * PX_PER_CM,
					(f.height ?? 80) * PX_PER_CM,
					0,
					f.path,
					f.name
				)
			};
			grid.appendChild(item);
		});
		lib.appendChild(title); lib.appendChild(grid);
	}
}

function getBase64FromSVGPath(path) {
	return base64Imgs[path];
}

// --- UTILS ---
function genName() {
	const d = new Date();
	return `Ma scene ${d.getDate().toString().padStart(2, '0')}-${(d.getMonth() + 1).toString().padStart(2, '0')}-${d.getFullYear()}`;
}

function getRectPos(index, total, width, height) {
	const perimeter = (width + height) * 2;
	const step = perimeter / total;
	const dist = (index * step + height + width * 1.5) % perimeter;
	if (dist <= width) return { x: dist, y: 0 };
	if (dist <= width + height) return { x: width, y: dist - width };
	if (dist <= width * 2 + height) return { x: width - (dist - (width + height)), y: height };
	return { x: 0, y: height - (dist - (width * 2 + height)) };
}

function distToSegment(p, v, w) {
	const l2 = (v.x - w.x) ** 2 + (v.y - w.y) ** 2;
	if (l2 === 0) return Math.sqrt((p.x - v.x) ** 2 + (p.y - v.y) ** 2);
	let t = Math.max(0, Math.min(1, ((p.x - v.x) * (w.x - v.x) + (p.y - v.y) * (w.y - v.y)) / l2));
	return Math.sqrt((p.x - (v.x + t * (w.x - v.x))) ** 2 + (p.y - (v.y + t * (w.y - v.y))) ** 2);
}

function getOrthoPoints(points, inverse = true) {
	let ortho = [points[0], points[1]];
	for (let i = 0; i < points.length - 2; i += 2) {
		if (inverse) ortho.push(points[i], points[i + 3], points[i + 2], points[i + 3]);
		else ortho.push(points[i + 2], points[i + 1], points[i + 2], points[i + 3]);
	}
	return ortho;
}

// Short non-blocking message at the bottom of the canvas
let toastTimer = null;
function showToast(message) {
	const toast = document.getElementById('toast');
	if (!toast) return;
	toast.textContent = message;
	toast.classList.add('visible');
	clearTimeout(toastTimer);
	toastTimer = setTimeout(() => toast.classList.remove('visible'), 2500);
}

function toggleGrid(visible) { showGrid = visible; drawGrid(); saveHistory(); }

function showHelp() {
	const help = document.getElementById('help-modal');
	help.classList.toggle('hidden');
	// prevent the immediate document click (which triggered the toggle)
	helpToggleLock = true;
	setTimeout(() => { helpToggleLock = false; }, 100);
}

function closeHelp() {
	const help = document.getElementById('help-modal');
	if (help && !help.classList.contains('hidden')) help.classList.add('hidden');
}

// Close help modal when clicking outside of it
document.addEventListener('click', (e) => {
	const help = document.getElementById('help-modal');
	if (!help) return;
	if (helpToggleLock) return;
	if (help.classList.contains('hidden')) return;
	if (!help.contains(e.target)) {
		help.classList.add('hidden');
	}
});

function setAllCategories(collapse) {
	const titles = document.querySelectorAll('.category-title');
	const grids = document.querySelectorAll('.bank-grid');

	titles.forEach(t => {
		if (collapse) t.classList.add('collapsed');
		else t.classList.remove('collapsed');
	});

	grids.forEach(g => {
		if (collapse) g.classList.add('collapsed');
		else g.classList.remove('collapsed');
	});
}

function addNewNote(text = "Nouvelle note", x = 100, y = 100, color = "#ffffff", fontSize = 160, select = true, rotation = 0) {
	const note = new Konva.Text({
		text: text,
		x: x,
		y: y,
		rotation: rotation,
		fontSize: fontSize,
		fontFamily: 'Segoe UI',
		fill: color,
		fontStyle: 'bold',
		draggable: true,
		name: 'free-text'
	});

	const targetGroup = categoryGroups["Notes"];

	note.on('dragmove', () => {
		note.position({
			x: Math.round(note.x() / SNAP_SIZE) * SNAP_SIZE,
			y: Math.round(note.y() / SNAP_SIZE) * SNAP_SIZE
		});
		if (note.getLayer()) note.getLayer().batchDraw();
	});

	note.on('dragstart', () => { if (isMeasuring) note.stopDrag(); });
	note.on('dragend', () => saveHistory());

	note.on('click tap', (e) => {
		e.cancelBubble = true;
		if (e.evt.shiftKey) return; // Shift is reserved for measuring
		const isMulti = e.evt.ctrlKey || e.evt.metaKey;

		if (!isMulti) {
			deselectAll();
			selectedGears = [note];
		} else {
			if (selectedGears.includes(note)) {
				selectedGears = selectedGears.filter(g => g !== note);
			} else {
				selectedGears.push(note);
			}
		}
		updateSelectionUI();
		if (note.getLayer()) note.getLayer().batchDraw();
	});

	if (targetGroup) {
		targetGroup.add(note);
		mainLayer.batchDraw();
	}
	if (select) {
		selectedGears = [note];
		updateSelectionUI();
	}
	saveHistory();
	return note;
}

function refreshFamilyInputs(gear) {
	const container = document.getElementById('family-inputs-container');
	container.innerHTML = ''; // On vide

	// Pour chaque famille définie dans la config
	Object.keys(CABLE_FAMILIES).forEach(famKey => {
		const fam = CABLE_FAMILIES[famKey];
		const conn = gear.connections[famKey] || { in: 0, out: 0 };

		const div = document.createElement('div');
		div.style.marginBottom = "10px";
		div.innerHTML = `
            <label style="color:${fam.color}">${fam.label}</label>
            <div style="display: flex; gap: 5px;">
                <input type="number" min="0" placeholder="In" value="${conn.in}"
                    onchange="updateGearConnections('${famKey}', 'in', this.value)" style="flex:1">
                <input type="number" min="0" placeholder="Out" value="${conn.out}"
                    onchange="updateGearConnections('${famKey}', 'out', this.value)" style="flex:1">
            </div>
        `;
		container.appendChild(div);
	});
}

function updateGearConnections(family, type, value) {
	if (selectedGears.length !== 1) return;
	const gear = selectedGears[0];

	if (!gear.connections[family]) gear.connections[family] = { in: 0, out: 0 };
	const count = Math.max(0, parseInt(value) || 0);
	gear.connections[family][type] = count;

	const sameKind = gear.find('.anchor').filter(a => a.family === family && a.iotype === type);

	// Remove extra anchors and any cable plugged into them
	sameKind.filter(a => a.i >= count).forEach(a => {
		cables = cables.filter(c => {
			if (c.fromId === a.id() || c.toId === a.id()) {
				destroyCable(c);
				return false;
			}
			return true;
		});
		a.destroy();
	});

	// Add missing anchors on the gear perimeter
	const img = gear.findOne('.icon');
	for (let i = 0; i < count; i++) {
		if (sameKind.some(a => a.i === i)) continue;
		const pos = getRectPos(i, count, img.width(), img.height());
		createSingleAnchor(gear, pos.x, pos.y, family, type, null, i);
	}

	updateAllCables();
	saveHistory();
	if (gear.getLayer()) {
		gear.getLayer().draw();
	}
}

let colorHistory = Object.values(CABLE_FAMILIES).map(f => f.color);
let lastUsedPicker = null;

document.querySelectorAll('input[type="color"]').forEach(picker => {
	picker.addEventListener('mousedown', () => {
		lastUsedPicker = picker;
	});

	picker.addEventListener('change', (e) => {
		const newColor = e.target.value.toUpperCase();

		if (!colorHistory.includes(newColor)) {
			colorHistory.unshift(newColor);
			if (colorHistory.length > 8) colorHistory.pop();
			updateHistoryUI();
		}
	});
});

function updateHistoryUI() {
	const container = document.getElementById('color-history-list');
	if (!container) return;

	container.innerHTML = '';
	colorHistory.forEach(color => {
		const swatch = document.createElement('div');
		swatch.className = 'history-swatch';
		swatch.style.backgroundColor = color;
		swatch.title = color;

		swatch.onclick = () => {
			if (lastUsedPicker) {
				lastUsedPicker.value = color;
				lastUsedPicker.dispatchEvent(new Event('input'));
				lastUsedPicker.dispatchEvent(new Event('change'));
			}
		};
		container.appendChild(swatch);
	});
}
updateHistoryUI();

function refreshGroupToggles() {
	const container = document.getElementById('groups-toggles-container');
	if (!container) return;

	// On vide pour éviter les doublons au rafraîchissement
	container.innerHTML = '';

	// Toggle spécial pour les câbles
	const cableDiv = document.createElement('div');
	cableDiv.className = 'toggle-container not-hidden';
	cableDiv.id = 'toggle-cables';
	cableDiv.innerHTML = `
        <label style="margin:0; font-size: 10px;">Cables</label>
        <label class="switch">
            <input type="checkbox" checked onchange="toggleCategoryGroup('Cables', this.checked)">
            <span class="slider"></span>
        </label>`;
	container.appendChild(cableDiv);

	// Toggles pour chaque groupe Konva existant
	Object.keys(categoryGroups).forEach(cat => {
		const div = document.createElement('div');
		div.className = 'toggle-container not-hidden';
		// Utilisation d'un ID cohérent pour le CSS
		div.id = `toggle-${cat.replace(/\s+/g, '-').toLowerCase()}`;
		div.innerHTML = `
            <label style="margin:0; font-size: 10px;">${cat}</label>
            <label class="switch">
                <input type="checkbox" checked onchange="toggleCategoryGroup('${cat}', this.checked)">
                <span class="slider"></span>
            </label>
        `;
		container.appendChild(div);
	});
}

function toggleCategoryGroup(category, isVisible) {
	if (category === 'Cables') {
		toggleAllCablesVisibility(isVisible);
		const div = document.getElementById('toggle-cables');
		if (div) {
			div.classList.toggle('hidden', !isVisible);
			div.classList.toggle('not-hidden', isVisible);
		}
	} else {
		const group = categoryGroups[category];
		if (group) {
			group.visible(isVisible);
			// On reconstruit l'ID comme dans refreshGroupToggles
			const divId = `toggle-${category.replace(/\s+/g, '-').toLowerCase()}`;
			const relatedDiv = document.getElementById(divId);
			if (relatedDiv) {
				relatedDiv.classList.toggle('hidden', !isVisible);
				relatedDiv.classList.toggle('not-hidden', isVisible);
			}
			mainLayer.batchDraw();
		}
	}

	const allCheckboxes = Array.from(document.querySelectorAll('#groups-toggles-container input[type="checkbox"]'));
    const masterToggle = document.getElementById('toggle-all-groups');
    if (masterToggle) {
        const anyChecked = allCheckboxes.some(cb => cb.checked);
        const allChecked = allCheckboxes.every(cb => cb.checked);

        // If all are checked, master is checked. If all are unchecked, master is unchecked.
        if (allChecked) masterToggle.checked = true;
        if (!anyChecked) masterToggle.checked = false;
    }
}

function toggleAllGroups(isVisible) {
    const cableToggle = document.querySelector('#toggle-cables input[type="checkbox"]');
    if (cableToggle && cableToggle.checked !== isVisible) {
        cableToggle.checked = isVisible;
        toggleCategoryGroup('Cables', isVisible);
    }

    Object.keys(categoryGroups).forEach(cat => {
        const divId = `toggle-${cat.replace(/\s+/g, '-').toLowerCase()}`;
        const checkbox = document.querySelector(`#${divId} input[type="checkbox"]`);

        if (checkbox && checkbox.checked !== isVisible) {
            checkbox.checked = isVisible;
            toggleCategoryGroup(cat, isVisible);
        }
    });
}