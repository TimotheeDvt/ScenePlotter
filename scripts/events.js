// Transformer Event
tr.on('transform', () => {
	selectedGears.forEach(gear => {
		if (gear.hasName('free-text')) {
			// Bake the scale into the font size so it is kept on save/undo
			gear.fontSize(Math.max(1, Math.round(gear.fontSize() * gear.scaleX())));
			gear.scale({ x: 1, y: 1 });
			if (selectedGears.length === 1) document.getElementById('note-size-input').value = gear.fontSize();
			return;
		}
		if (!gear.hasName('gear')) return;
		const img = gear.findOne('.icon');
		const text = gear.findOne('Text');
		const newWidth = img.width() * img.scaleX();
		const newHeight = img.height() * img.scaleY();

		if (selectedGears.length === 1) {
			document.getElementById('prop-size-cm').value = (newWidth / PX_PER_CM).toFixed(1);
		}

		img.width(newWidth); img.height(newHeight); img.scaleX(1); img.scaleY(1);
		text.width(newWidth); text.y(newHeight + 50);
	});
	updateIO();
	updateAllCables();
});

tr.on('transformend', () => { updateAllCables(); saveHistory(); });

// Cable handles follow dragged gears by the leader gear's snapped offset
let handleDrag = null;

function beginHandleDrag(leader) {
	if (handleDrag || !leader) return;
	const moving = selectedGears.includes(leader) ? selectedGears.filter(n => n.hasName('gear')) : [leader];
	const prefixes = moving.map(g => g.id() + '-');
	const touches = id => prefixes.some(p => id.startsWith(p));
	const handles = new Set();
	cables.forEach(c => {
		if (touches(c.fromId) || touches(c.toId)) c.handles.forEach(h => handles.add(h));
	});
	handleDrag = {
		leader,
		origin: { x: leader.x(), y: leader.y() },
		handles: [...handles].map(h => ({ h, x: h.x(), y: h.y() }))
	};
}

function updateHandleDrag() {
	if (!handleDrag) return;
	const dx = handleDrag.leader.x() - handleDrag.origin.x;
	const dy = handleDrag.leader.y() - handleDrag.origin.y;
	handleDrag.handles.forEach(({ h, x, y }) => h.position({ x: x + dx, y: y + dy }));
}

function endHandleDrag() {
	updateHandleDrag();
	handleDrag = null;
}

tr.on('dragstart', () => beginHandleDrag(selectedGears.find(n => n.hasName('gear'))));
tr.on('dragmove', () => { updateHandleDrag(); updateAllCables(); });
tr.on('dragend', () => { endHandleDrag(); updateAllCables(); });

// Zoom
stage.on('wheel', (e) => {
	e.evt.preventDefault();
	const oldScale = stage.scaleX();
	const pointer = stage.getPointerPosition();
	const mousePointTo = { x: (pointer.x - stage.x()) / oldScale, y: (pointer.y - stage.y()) / oldScale };
	const newScale = e.evt.deltaY < 0 ? oldScale * 1.1 : oldScale / 1.1;

	if (newScale > 0 && newScale < Infinity) {
		stage.scale({ x: newScale, y: newScale });
		const newPos = { x: pointer.x - mousePointTo.x * newScale, y: pointer.y - mousePointTo.y * newScale };
		stage.position(newPos);
		stage.batchDraw();
	}
});

// Canvas Drag (Middle click)
stage.container().addEventListener('mousedown', (e) => {
	if (e.button === 1) stage.startDrag();
});

// Selection Rect & Cable Drawing Logic
let selectionRect = new Konva.Rect({ fill: 'rgba(0, 122, 204, 0.3)', stroke: '#007acc', strokeWidth: 1, visible: false, listening: false });
tempLayer.add(selectionRect);

stage.on('mousedown', (e) => {

	if (e.evt.shiftKey) {
		const pos = stage.getRelativePointerPosition();
		isMeasuring = true; // <--- Crucial : il manquait cette ligne

		const local_snap_size = SNAP_SIZE / 2;
		selectionStartPos = {
			x: Math.round(pos.x / local_snap_size) * local_snap_size,
			y: Math.round(pos.y / local_snap_size) * local_snap_size
		};

		// Préparation visuelle
		measurementStartCircle.position(selectionStartPos).visible(true);
		measurementEndCircle.position(selectionStartPos).visible(true);
		measurementLine.points([selectionStartPos.x, selectionStartPos.y, selectionStartPos.x, selectionStartPos.y]).visible(true);
		measurementText.text('0.00 cm').visible(true);

		tempLayer.draw();
		return; // On arrête ici pour ne pas déclencher la sélection
	}

	if (e.target !== stage) return;

	const pos = stage.getRelativePointerPosition();

	if (e.evt.button != 0) return;

	if (selectedGears.length > 0) {
		const selectionBox = tr.getClientRect();

		if (pos.x >= selectionBox.x && pos.x <= selectionBox.x + selectionBox.width &&
			pos.y >= selectionBox.y && pos.y <= selectionBox.y + selectionBox.height) {
			return;
		}
	}

	if (!e.evt.ctrlKey && !e.evt.shiftKey) {
		selectedGears = [];
		cables.forEach(c => {
			c.isSelected = false;
			c.line.strokeWidth(40);
			if (c.handlesGroup) c.handlesGroup.visible(false);
		});
		tr.nodes([]);
		updateSelectionUI();
	}
	selectionStartPos = pos;
	selectionRect.visible(true);
	selectionRect.width(0);
	selectionRect.height(0);
	tempLayer.draw();
});

stage.on('mousemove touchmove', (e) => {
	if (isMeasuring) {
		const pos = stage.getRelativePointerPosition();

		const local_snap_size = SNAP_SIZE / 2;
		const snappedX = Math.round(pos.x / local_snap_size) * local_snap_size;
		const snappedY = Math.round(pos.y / local_snap_size) * local_snap_size;

		measurementLine.points([selectionStartPos.x, selectionStartPos.y, snappedX, snappedY]);

		measurementEndCircle.position({ x: snappedX, y: snappedY });

		const dx = snappedX - selectionStartPos.x;
		const dy = snappedY - selectionStartPos.y;
		const distancePx = Math.sqrt(dx * dx + dy * dy);
		const distanceCm = (distancePx / PX_PER_CM);
		let length;
		const lengthCm = parseFloat(distanceCm);
		if (lengthCm >= 100) {
			const meters = Math.floor(lengthCm / 100);
			const centimeters = Math.round(lengthCm % 100);
			if (meters > 0 && centimeters > 0) {
				length = `${meters} m ${centimeters} cm`;
			} else if (meters > 0) {
				length = `${meters} m`;
			} else {
				length = `${centimeters} cm`;
			}
		} else {
			length = `${Math.round(lengthCm)} cm`;
		}

		measurementText.text(length);
		measurementText.position({ x: snappedX + 100, y: snappedY - 150 });

		tempLayer.batchDraw();
		return;
	}
	if (selectionRect.visible()) {
		const pos = stage.getRelativePointerPosition();
		selectionRect.setAttrs({
			x: Math.min(pos.x, selectionStartPos.x),
			y: Math.min(pos.y, selectionStartPos.y),
			width: Math.abs(pos.x - selectionStartPos.x),
			height: Math.abs(pos.y - selectionStartPos.y),
		});
		tempLayer.batchDraw();
	}
	if (activeAnchor) {
		const pos = stage.getRelativePointerPosition();
		const start = activeAnchor.getAbsolutePosition(stage);

		const familyColor = CABLE_FAMILIES[activeAnchor.family]
			? CABLE_FAMILIES[activeAnchor.family].color
			: '#ffffff';

		const dx = pos.x - start.x;
		const dy = pos.y - start.y;
		if (isOrtho) {
			dragLine.points([start.x, start.y, start.x + dx, start.y, start.x + dx, start.y + dy, start.x + dx, start.y + dy]);
		} else {
			dragLine.points([start.x, start.y, pos.x, pos.y]);
		}
		dragLine.stroke(familyColor);
		dragLine.visible(true);

		let distancePx;
		if (isOrtho) {
			distancePx = Math.abs(dx) + Math.abs(dy);
		} else {
			distancePx = Math.sqrt(dx * dx + dy * dy);
		}
		const distanceCm = (distancePx / PX_PER_CM);
		const length = distanceCm >= 100
			? `${Math.floor(distanceCm / 100)} m ${Math.round(distanceCm % 100)} cm`
			: `${Math.round(distanceCm)} cm`;
		measurementText.text(length);
		measurementText.position({ x: pos.x + 100, y: pos.y - 150 });
		measurementText.visible(true);
		tempLayer.batchDraw();
	}
});

window.addEventListener('mouseup', (e) => {
	measurementText.visible(false);
	if (isMeasuring) {
		isMeasuring = false;
		measurementStartCircle.visible(false);
		measurementEndCircle.visible(false);
		measurementLine.visible(false);
		measurementText.visible(false);
		tempLayer.draw();
	}
	if (selectionRect.visible()) {
		selectionRect.visible(false);

		if (selectionRect.width() < 2 && selectionRect.height() < 2) {
            tempLayer.draw();
            return;
        }
		const box = selectionRect.getClientRect();

		const gears = stage.find('.gear');
		const notes = stage.find('.free-text');

		let newlySelectedElements = [...gears, ...notes].filter(el =>
			Konva.Util.haveIntersection(box, el.getClientRect())
		);

		cables.forEach(c => {
			const isIntersecting = Konva.Util.haveIntersection(box, c.line.getClientRect());

			if (isIntersecting) {
				c.isSelected = true;
				c.line.strokeWidth(80);
				if (c.handlesGroup) c.handlesGroup.visible(true);
			} else if (!e.shiftKey && !e.ctrlKey) {
				c.isSelected = false;
				c.line.strokeWidth(40);
				if (c.handlesGroup) c.handlesGroup.visible(false);
			}
		});

		if (e.shiftKey || e.ctrlKey) {
			newlySelectedElements.forEach(el => {
				if (!selectedGears.includes(el)) selectedGears.push(el);
			});
		} else {
			selectedGears = newlySelectedElements;
		}

		updateSelectionUI();

		tempLayer.draw();
		mainLayer.draw();
	}
	if (activeAnchor) {
		const pos = stage.getRelativePointerPosition();
		const target = stage.find('.anchor').find(a => {
			const p = a.getAbsolutePosition(stage);
			return Math.sqrt((pos.x - p.x) ** 2 + (pos.y - p.y) ** 2) < ANCHOR_HIT_RADIUS && a !== activeAnchor;
		});
		if (target) createCable(activeAnchor, target, []);
		activeAnchor = null;
		dragLine.visible(false);
		dragLine.stroke('#FFFFFF');
		showAllAnchors(false);
		tempLayer.batchDraw();
	}
});

// Shortcuts
window.addEventListener('keydown', (e) => {
	const activeEl = document.activeElement;
	const isTyping = activeEl && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA' || activeEl.isContentEditable);
	const mod = e.ctrlKey || e.metaKey;
	const key = e.key.toLowerCase();

	// Global shortcuts, active even while typing
	if (mod && key === 's') { e.preventDefault(); saveStage(); return; }
	if (mod && key === 'o') { e.preventDefault(); document.getElementById('orthoToggle').click(); return; }
	if (mod && key === 'e') { e.preventDefault(); centerStage(); stage.batchDraw(); return; }
	if (e.key === 'Escape') {
		const help = document.getElementById('help-modal');
		if (help && !help.classList.contains('hidden')) help.classList.add('hidden');
		deselectAll();
		return;
	}

	// Leave native text editing shortcuts alone inside fields
	if (isTyping) return;

	if (e.key === 'Delete' || e.key === 'Backspace') {
		e.preventDefault();
		executeDelete();
	}
	if (mod && key === 'c') copyGears();
	if (mod && key === 'v') pasteGears();
	if (mod && key === 'x') cutGears();
	if (mod && key === 'a') {
		e.preventDefault();
		selectedGears = [...stage.find('.gear'), ...stage.find('.free-text')];
		cables.forEach(c => {
			c.isSelected = true;
			c.line.strokeWidth(80);
			if (c.handlesGroup) c.handlesGroup.visible(true);
		});

		updateSelectionUI();
		mainLayer.batchDraw();
	}
	if (mod && key === 'z') { e.preventDefault(); return; if (historyStep > 0) applyHistory(--historyStep); }
	if (mod && key === 'y') { return; if (historyStep < history.length - 1) applyHistory(++historyStep); }
});

stage.on('click tap', (e) => { if (e.target === stage) deselectAll(); });
function fitStageToContainer() {
	stage.width(container.offsetWidth);
	stage.height(container.offsetHeight);
	drawGrid();
	updateAllCables();
}
window.addEventListener('resize', fitStageToContainer);

// Resizable side panels
const SIDEBAR_MIN = 200;
const SIDEBAR_MAX = 600;
const SIDEBAR_DEFAULT = 280;

function setSidebarWidth(panel, width) {
	const w = Math.max(SIDEBAR_MIN, Math.min(SIDEBAR_MAX, width));
	panel.style.width = w + 'px';
	return w;
}

document.querySelectorAll('.resizer').forEach(handle => {
	const panel = document.getElementById(handle.dataset.target);
	const isLeft = handle.dataset.side === 'left';
	const storageKey = 'sidebarWidth-' + handle.dataset.target;

	try {
		const saved = parseInt(localStorage.getItem(storageKey));
		if (saved) setSidebarWidth(panel, saved);
	} catch (err) { /* storage unavailable */ }

	let startX = 0, startWidth = 0, frame = null;

	const onMove = (e) => {
		const dx = e.clientX - startX;
		setSidebarWidth(panel, startWidth + (isLeft ? dx : -dx));
		if (!frame) frame = requestAnimationFrame(() => { frame = null; fitStageToContainer(); });
	};

	const onUp = (e) => {
		handle.releasePointerCapture(e.pointerId);
		handle.removeEventListener('pointermove', onMove);
		handle.removeEventListener('pointerup', onUp);
		handle.classList.remove('dragging');
		document.body.classList.remove('resizing');
		fitStageToContainer();
		try { localStorage.setItem(storageKey, parseInt(panel.style.width)); } catch (err) { }
	};

	handle.addEventListener('pointerdown', (e) => {
		if (e.button !== 0) return;
		e.preventDefault();
		startX = e.clientX;
		startWidth = panel.getBoundingClientRect().width;
		handle.setPointerCapture(e.pointerId);
		handle.addEventListener('pointermove', onMove);
		handle.addEventListener('pointerup', onUp);
		handle.classList.add('dragging');
		document.body.classList.add('resizing');
	});

	handle.addEventListener('dblclick', () => {
		setSidebarWidth(panel, SIDEBAR_DEFAULT);
		fitStageToContainer();
		try { localStorage.removeItem(storageKey); } catch (err) { }
	});
});
// Match the stage to restored panel widths; ui.js draws the grid and centers afterwards
stage.width(container.offsetWidth);
stage.height(container.offsetHeight);
stage.container().addEventListener('contextmenu', (e) => e.preventDefault());