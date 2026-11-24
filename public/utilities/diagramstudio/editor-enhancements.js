'use strict';
/* Unified Diagramstudio canvas tools. Loaded after app.js and extensions.js as a classic script.
 * All edits are applied to the parsed diagram model, validated, and regenerated before export. */
(() => {
  const byId = (id) => document.getElementById(id);
  const en = LANGUAGE === 'en';
  const tr = (no, english) => en ? english : no;
  const graphs = new Set(['flowchart', 'tree', 'state', 'uml-activity']);
  const itemKinds = new Set(['process', 'cycle', 'layers', 'mindmap', 'venn']);
  const history = new Map();
  const preview = document.querySelector('.ds-page .preview');
  const rendered = byId('rendered');
  if (!preview || !rendered) return;
  let selection = null;
  let graphConnectMode = false;
  let vennDrag = null;
  let activeZoom = null;
  let internallyApplying = false;
  const num = v => Number(v);
  const trim = value => String(value ?? '').trim();
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const clone = value => structuredClone(value);
  const modes = ['actor', 'case', 'association', 'include', 'extend'];
  const slots = () => current ? canvasSlotsFor(current) : [];
  const minItems = kind => kind === 'cycle' ? 3 : kind === 'venn' ? 3 : 2;
  function histories(kind) {
    if (!history.has(kind)) history.set(kind, { undo: [], redo: [] });
    return history.get(kind);
  }
  function pushHistory(kind, snapshot) {
    const h = histories(kind);
    h.undo.push(clone(snapshot));
    if (h.undo.length > 40) h.undo.shift();
    h.redo.length = 0;
  }
  function notice(message, error = false) {
    const status = byId('ds-enhance-status');
    if (status) { status.textContent = message; status.classList.toggle('error', error); }
  }
  const originalSvgFor = svgFor;
  svgFor = function (...args) {
    return originalSvgFor(...args)
      .replace('<svg ', '<svg font-family="Inter, ui-sans-serif, system-ui, sans-serif" ')
      .replace('font-family="Georgia,serif" font-style="italic"',
        'font-family="Inter, ui-sans-serif, system-ui, sans-serif" font-style="normal" font-weight="750"');
  };
  // Accept either 2-set (three inner regions) or 3-set (seven inner regions) Venn input.
  // Four labels are a useful simplified 3-set view; unlabelled pairwise regions remain editable.
  const originalParse = parseInput;
  parseInput = function (source, kind) {
    if (kind === 'venn') {
      const raw = trim(source);
      const isThree = /^Venn\s*\(3\)\s*:/i.test(raw);
      const body = raw.replace(/^Venn\s*\([23]\)\s*:\s*/i, '');
      const items = body.split('|').map(s => trim(s));
      if (isThree) {
        if (items.length !== 4 && items.length !== 7)
          throw Error(tr('Venn med tre sett krever 4 eller 7 regionetiketter.', 'Three-set Venn needs 4 or 7 region labels.'));
        if (items.length === 4) items.splice(3, 1, '', '', '', items[3]);
        if ([0, 1, 2, 6].some(i => !items[i]))
          throw Error(tr('De tre eksklusive områdene og sentrum må ha etiketter.', 'The three exclusive regions and centre need labels.'));
        items.forEach(s => { if (s.length > 28) throw Error(tr('Maks 28 tegn per region.', 'Maximum 28 characters per region.')); });
        return { kind, sets: 3, items };
      }
      if (items.length !== 3 || items.some(s => !s || s.length > 28))
        throw Error(tr('Venn med to sett krever tre regionetiketter.', 'Two-set Venn needs three region labels.'));
      return { kind, sets: 2, items };
    }
    // Permit explicit, unconnected boxes in graph templates without silently adding arrows.
    if (graphs.has(kind) && /^(?:Nodes|Noder):/i.test(trim(source)))
      return { ...graphInput(source, 'architecture', kind === 'state'), kind };
    return originalParse(source, kind);
  };
  // The existing guided Venn form assumes two circles. Keep its fields in sync
  // with the active Venn model so editing never silently discards third-set data.
  if (typeof TEMPLATE_FIELDS !== 'undefined' && typeof syncGuidedFields === 'function' &&
      typeof extractFields === 'function' && typeof inputFromFields === 'function') {
    const twoSetFields = TEMPLATE_FIELDS.venn;
    const threeSetFields = [
      ['venn_a', 'Bare A'], ['venn_b', 'Bare B'], ['venn_c', 'Bare C'],
      ['venn_ab', 'A og B'], ['venn_ac', 'A og C'], ['venn_bc', 'B og C'],
      ['venn_abc', 'Felles for A, B og C']
    ];
    const translated = [
      'A only', 'B only', 'C only', 'A and B', 'A and C', 'B and C', 'A and B and C'
    ];
    const keys = threeSetFields.map(pair => pair[0]);
    if (typeof GUIDED_NAMES_EN !== 'undefined')
      keys.forEach((key, i) => { GUIDED_NAMES_EN[key] = translated[i]; });
    const previousExtract = extractFields;
    extractFields = function (kind, source) {
      if (kind !== 'venn') return previousExtract(kind, source);
      const model = parseInput(source, 'venn');
      if (model.sets !== 3) return previousExtract(kind, source);
      return Object.fromEntries(keys.map((key, i) => [key, model.items[i]]));
    };
    const previousFromFields = inputFromFields;
    inputFromFields = function (kind, values) {
      if (kind !== 'venn' || current?.kind !== 'venn' || current.sets !== 3)
        return previousFromFields(kind, values);
      const labels = keys.map(key => String(values[key] ?? '').trim());
      if ([0, 1, 2, 6].some(index => !labels[index]))
        throw Error(tr('Tre sett og fellesområdet krever etiketter.', 'The three sets and shared centre need labels.'));
      const source = 'Venn (3): ' + labels.join(' | ');
      parseInput(source, kind);
      return source;
    };
    const originalSync = syncGuidedFields;
    syncGuidedFields = function (...args) {
      TEMPLATE_FIELDS.venn = current?.kind === 'venn' && current.sets === 3 ? threeSetFields : twoSetFields;
      return originalSync(...args);
    };
  }
  const originalSerialize = serializeCanvasGraph;
  serializeCanvasGraph = function (g) {
    if (graphs.has(g.kind)) {
      const names = Object.fromEntries(g.nodes.map(node => [node.id, node.label]));
      return `${en ? 'Nodes' : 'Noder'}: ${g.nodes.map(n => n.label).join(', ')}\n` +
        `${en ? 'Links' : 'Koblinger'}: ${g.edges.map(edge => names[edge.from] + ' -> ' + names[edge.to] + (edge.label ? ` [${edge.label}]` : '')).join('; ')}`;
    }
    if (g.kind === 'venn') return (g.sets === 3 ? 'Venn (3): ' : 'Venn (2): ') +
      g.items.join(' | ');
    return originalSerialize(g);
  };
  // Venn sets are real circles on the canvas; their geometry can be moved.
  renderVenn = function (g) {
    const three = g.sets === 3;
    const defaults = three ? [[365,340],[535,340],[450,425]] : [[340,275],[544,275]];
    const points = defaults.map((position,i) => g.positions?.[i] ?? position);
    const radius = three ? 175 : 159;
    const [a,b,c] = points;
    const coords = three ? [
      [a[0]-85,a[1]-55], [b[0]+85,b[1]-55], [c[0],c[1]+105],
      [(a[0]+b[0])/2,(a[1]+b[1])/2-95],
      [(a[0]+c[0])/2-42,(a[1]+c[1])/2+30],
      [(b[0]+c[0])/2+42,(b[1]+c[1])/2+30],
      [(a[0]+b[0]+c[0])/3,(a[1]+b[1]+c[1])/3]
    ] : [[a[0]-80,a[1]],[(a[0]+b[0])/2,(a[1]+b[1])/2+9],[b[0]+80,b[1]]];
    const fills = ['#c8e0f2','#f1c7b7','#c9e3cf'];
    const strokes = ['#4b789b',C.accent,'#477969'];
    const circles = points.map(([x,y],i) => `<circle data-ds-set="${i}" tabindex="0" role="button" aria-label="${E(tr('Flytt sett ','Move set ')+(i+1))}" cx="${x}" cy="${y}" r="${radius}" fill="${fills[i]}" fill-opacity=".56" stroke="${strokes[i]}" stroke-width="2"/>`).join('');
    const labels = coords.map(([x,y],i) => {
      const text = g.items[i] ? t(x,y,nodeLabel(g.items[i],16),13,C.ink,'middle','font-weight="700"') : '';
      return `<rect data-ds-region="${i}" x="${x-32}" y="${y-19}" width="64" height="29" fill="transparent" role="button" tabindex="0" aria-label="${E(tr('Rediger region ','Edit region ')+(i+1))}"/>` + text;
    }).join('');
    return sheet('venn',three?900:890,three?640:460,circles+labels);
  };
  const originalSlots = canvasSlotsFor;
  canvasSlotsFor = function (g) {
    if (graphs.has(g.kind)) {
      const base=originalSlots(g);
      const ids=new Set(base.map(x=>x.id));
      g.edges.forEach((edge,i)=>{if(!ids.has(`edges:${i}`))base.push({
        id:`edges:${i}`,value:edge.label||`${g.nodes.find(n=>n.id===edge.from)?.label} → ${g.nodes.find(n=>n.id===edge.to)?.label}`,
        max:14,change:(d,v)=>{d.edges[i].label=v;}
      });});
      return base;
    }
    if (g.kind === 'uml-class') {
      const base=originalSlots(g),ids=new Set(base.map(x=>x.id));
      g.relations.forEach((rel,i)=>{if(!ids.has(`relation:${i}`))base.push({
        id:`relation:${i}`,value:rel.label||`${rel.from} ${rel.type} ${rel.to}`,max:24,
        change:(d,v)=>{d.relations[i].label=v;}
      });});
      return base;
    }
    if (g.kind === 'venn') return g.items.map((value, i) => ({
      id: `items:${i}`, value: String(value), max: 28,
      change: (d,v) => { d.items[i] = v; }
    }));
    return originalSlots(g);
  };
  const originalApplyCanvas = applyCanvasValue;
  applyCanvasValue = function (value) {
    if(canvasAdding && current?.kind!=='architecture' && current.kind!=='mindmap' &&
       (graphs.has(current.kind) || ['process','cycle','layers'].includes(current.kind))){
      commit(g=>addContent(g,'item',{name:value}));
      closeCanvasEditor();refreshToolbar();return;
    }
    const before = current ? clone(current) : null;
    const result = originalApplyCanvas(value);
    if (before?.kind === 'venn' && current?.kind === 'venn' && before.positions) {
        current.positions = clone(before.positions);
        drawCanvas();
      }
    if (before && current?.kind === before.kind && !same(before,current) &&
        before.kind !== 'architecture' && !internallyApplying) pushHistory(before.kind,before);
    refreshToolbar();
    return result;
  };
  const originalGenerate = generate;
  generate = function (...args) {
    const before = current ? clone(current) : null;
    const ret = originalGenerate(...args);
    if (before && current?.kind === before.kind && !same(before, current) &&
        before.kind !== 'architecture' && !internallyApplying) pushHistory(before.kind,before);
    if (before && current?.kind !== before.kind) { selection = null; graphConnectMode = false; resetZoom(); }
    decorateExtraTargets();
    syncZoom();
    refreshToolbar();
    return ret;
  };
  const originalRedraw = redrawGraph;
  redrawGraph = function (...args) {
    const result = originalRedraw(...args);
    syncZoom();
    return result;
  };
  function commit(transform) {
    if (!current || current.kind === 'architecture') return;
    const before = clone(current);
    const draft = clone(current);
    transform(draft);
    const source = serializeCanvasGraph(draft);
    if (source.length > 2200) throw Error(tr('Maks 2200 tegn.', 'Maximum 2200 characters.'));
    const verified = parseInput(source, draft.kind);
    if (draft.kind === 'venn' && draft.positions) verified.positions = clone(draft.positions);
    svgFor(verified); // Reject a model that parses but cannot render (e.g. invalid tree roots).
    if (same(verified,before)) return;
    internallyApplying = true;
    try {
      current = verified;
      currentSource = source;
      byId('prompt').value = source;
      generate();
      if (typeof syncGuidedFields === 'function') syncGuidedFields();
      pushHistory(before.kind,before);
      notice(tr('Diagrammet er oppdatert.', 'Diagram updated.'));
    } finally { internallyApplying = false; }
  }
  function travel(key) {
    const h = histories(current.kind), from = h[key], into = h[key === 'undo' ? 'redo' : 'undo'];
    if (!from.length) return;
    const previous = from.pop();
    closeCanvasEditor();
    into.push(clone(current));
    internallyApplying = true;
    try {
      current = previous;
      const source = serializeCanvasGraph(current);
      byId('prompt').value = source;
      currentSource = source;
      generate();
      if (typeof syncGuidedFields === 'function') syncGuidedFields();
      notice(key === 'undo' ? tr('Endring angret.', 'Change undone.') : tr('Endring gjort om.', 'Change redone.'));
    } finally { internallyApplying = false; refreshToolbar(); }
  }
  function uniqueGraphName(g,raw) {
    const name = trim(raw);
    if (!name || g.nodes.some(n=>n.label.toLocaleLowerCase() === name.toLocaleLowerCase()))
      throw Error(tr('Boksnavnet må være unikt.', 'Box name must be unique.'));
    return name;
  }
  function addOptions(kind) {
    if (graphs.has(kind)) return [['box',tr('Boks','Box')]];
    return {
      process:[['item',tr('Steg','Step')]],
      cycle:[['item',tr('Fase','Phase')]],
      layers:[['item',tr('Lag','Layer')]],
      mindmap:[['item',tr('Gren','Branch')]],
      venn:[['region',tr('Rediger region','Edit region')],['set',tr('Bytt mellom 2 og 3 sett','Toggle 2/3 sets')]],
      timeline:[['milestone',tr('Milepæl','Milestone')]],
      sequence:[['message',tr('Melding','Message')]],
      'uml-usecase':[['usecase',tr('Brukstilfelle','Use case')]],
      'uml-usecase-advanced':[['actor',tr('Aktør','Actor')],['case',tr('Brukstilfelle','Use case')]],
      'uml-class':[['class',tr('Klasse','Class')],['member',tr('Klassemedlem','Class member')]],
      quadrant:[['point',tr('Punkt','Point')]],
      swimlane:[['task',tr('Oppgave','Task')],['lane',tr('Ansvarsbane og oppgave','Lane and task')]],
      kanban:[['card',tr('Kort','Card')],['column',tr('Kolonne','Column')]],
      comparison:[['card',tr('Punkt','Point')]]
    }[kind] || [];
  }
  function connectOptions(kind) {
    if (graphs.has(kind)) return [['edge',tr('Koble bokser','Connect boxes')]];
    return {
      sequence:[['message',tr('Melding mellom deltakere','Message between actors')]],
      'uml-usecase-advanced':modes.slice(2).map(x => [x,x]),
      'uml-class':[['relation',tr('Klasserelasjon','Class relation')]],
      venn:[['region',tr('Rediger overlapp','Edit overlap')]],
      quadrant:[['position',tr('Endre posisjon','Change position')]],
      swimlane:[['move',tr('Flytt oppgave','Move task')]],
      kanban:[['move',tr('Flytt kort','Move card')]],
      comparison:[['move',tr('Flytt punkt','Move point')]],
      'uml-usecase':[['move',tr('Flytt brukstilfelle','Move use case')]],
      process:[['reorder',tr('Endre rekkefølge','Reorder')]],
      cycle:[['reorder',tr('Endre rekkefølge','Reorder')]],
      layers:[['reorder',tr('Endre rekkefølge','Reorder')]],
      timeline:[['reorder',tr('Endre rekkefølge','Reorder')]],
      mindmap:[['reorder',tr('Endre rekkefølge','Reorder')]]
    }[kind] || [];
  }
  function makeOption(value, label) {
    const opt=document.createElement('option');opt.value=String(value);opt.textContent=String(label);return opt;
  }
  const btn = (id,label,parent,onClick) => {
    const b = document.createElement('button');b.type='button';b.id=id;b.textContent=label;
    b.className='ds-tool-button';b.addEventListener('click',onClick);parent.appendChild(b);return b;
  };
  const canvasHint=document.querySelector('.ds-page .canvas-toolbar > span');
  const originalHint=canvasHint?.textContent;
  const panel = document.createElement('div');panel.className='ds-enhance-tools';panel.id='ds-enhance-tools';panel.hidden=true;
  const row = document.createElement('div');row.className='ds-enhance-row';panel.appendChild(row);
  const add=btn('ds-add',tr('Legg til','Add'),row,()=>{
    if(current?.kind==='venn'){
      if(current.sets===3)return;
      try{commit(g=>addContent(g,'set',{}));selection='set:2';refreshToolbar();}
      catch(err){notice(err.message||String(err),true);}
    }else if(current?.kind==='mindmap' || graphs.has(current?.kind) || ['process','cycle','layers'].includes(current?.kind)){
      showCanvasEditor(null,true);
      byId('canvas-label').textContent=tr('Legg til nytt element','Add new item');
    }else openForm('add');
  });
  const connect=btn('ds-relate',tr('Koble / relasjon','Connect / relation'),row,()=>{
    if(graphs.has(current?.kind)){ graphConnectMode=graphConnectMode?false:true; notice(graphConnectMode?tr('Klikk kildeboks og deretter målboks.', 'Click source box, then destination box.'):tr('Kobling avbrutt.', 'Connection cancelled.')); }
    else openForm('connect');
  });
  const remove=btn('ds-remove',tr('Slett','Delete'),row,()=>{
    if(!selection){notice(tr('Velg et element i diagrammet først.', 'Select an element in the diagram first.'),true);return;}
    try { const selected=selection; commit(g=>deleteContent(g,selected));closeCanvasEditor();selection=null;refreshToolbar();}
    catch(err){notice(err.message||String(err),true);}
  });
  const rename=btn('ds-rename',tr('Endre tekst','Rename'),row,()=>{
    const selected=selectedSlot();
    if (!selected) {notice(tr('Velg et element først.', 'Select an element first.'),true);return;}
    showCanvasEditor(selected.id);
  });
  const undo=btn('ds-undo',tr('Angre','Undo'),row,()=>travel('undo'));
  const redo=btn('ds-redo',tr('Gjør om','Redo'),row,()=>travel('redo'));
  const selectionNotice=document.createElement('p');selectionNotice.className='ds-enhance-selected';selectionNotice.setAttribute('role','status');selectionNotice.setAttribute('aria-live','polite');panel.appendChild(selectionNotice);
  const form=document.createElement('form');form.id='ds-enhance-form';form.hidden=true;panel.appendChild(form);
  const status=document.createElement('p');status.id='ds-enhance-status';status.setAttribute('role','status');status.setAttribute('aria-live','polite');panel.appendChild(status);
  byId('canvas-graph-tools').after(panel);
  const zoomRow=document.createElement('div');zoomRow.className='ds-zoom-controls';
  const zOut=btn('ds-zoom-out','−',zoomRow,()=>stepZoom(1/1.25));zOut.title=tr('Zoom ut','Zoom out');zOut.setAttribute('aria-label',zOut.title);
  const zIn=btn('ds-zoom-in','+',zoomRow,()=>stepZoom(1.25));zIn.title=tr('Zoom inn','Zoom in');zIn.setAttribute('aria-label',zIn.title);
  const zReset=btn('ds-zoom-reset','⤾',zoomRow,resetZoom);zReset.title=tr('Tilbakestill visning','Reset view');zReset.setAttribute('aria-label',zReset.title);
  byId('preview-fit').before(zoomRow);
  function syncZoom() {
    const svg=rendered.querySelector('svg');if(!svg)return;
    if(activeZoom===null){svg.style.removeProperty('width');svg.style.removeProperty('height');return;}
    const box=svg.viewBox?.baseVal;const width=box?.width || Number(svg.getAttribute('width')) || 850;
    svg.style.width=Math.round(width*activeZoom)+'px';svg.style.height='auto';
  }
  function stepZoom(factor) {
    const svg=rendered.querySelector('svg');if(!svg)return;
    const natural=svg.viewBox?.baseVal.width || Number(svg.getAttribute('width')) || 850;
    const display=svg.getBoundingClientRect().width;
    const previous=activeZoom===null ? display/natural : activeZoom;
    activeZoom=Math.min(3,Math.max(.2,previous*factor));
    setPreviewFit(false);syncZoom();
  }
  function resetZoom() {
    activeZoom=null;
    if (typeof setPreviewFit === 'function') setPreviewFit(true);
    syncZoom();rendered.scrollLeft=0;rendered.scrollTop=0;
  }
  byId('preview-fit').addEventListener('click',()=>{activeZoom=null;syncZoom();});
  function selectedSlot() {
    const id=selection?.startsWith('set:') ? 'items:'+selection.split(':')[1] : selection;
    return slots().find(s=>s.id===id) || null;
  }
  function drawCanvas() {
    if(!current)return;
    rendered.innerHTML=svgFor(current,current.kind==='architecture');
    decorateCanvas();decorateExtraTargets();syncZoom();
  }
  function decorateExtraTargets() {
    if(!current || current.kind==='architecture')return;
    const svg=rendered.querySelector('svg');if(!svg)return;
    if(graphs.has(current.kind)) {
      svg.querySelectorAll('[data-ds-edge]').forEach(el=>el.remove());
      const paths=[...svg.querySelectorAll(':scope > path[fill="none"]')];
      current.edges.forEach((_,i)=>{
        const path=paths[i];if(!path)return;
        const hit=path.cloneNode(false);
        hit.removeAttribute('marker-end');hit.setAttribute('stroke','transparent');hit.setAttribute('stroke-width','13');
        hit.setAttribute('fill','none');hit.setAttribute('pointer-events','stroke');
        hit.dataset.dsEdge=String(i);hit.setAttribute('role','button');hit.setAttribute('tabindex','0');
        hit.setAttribute('aria-label',tr('Velg pil ','Select arrow ')+(i+1));
        // Keep the SVG hit target above later-painted boxes and labels.
        // It must remain a real mouse/keyboard target; do not fake a selection.
        svg.appendChild(hit);
      });
      svg.querySelectorAll('text[data-canvas-slot^="nodes:"]').forEach(el=>{
        const prior=el.previousElementSibling;
        if(prior && ['rect','polygon'].includes(prior.tagName.toLowerCase())) {
          prior.dataset.dsNode=el.dataset.canvasSlot;
          prior.setAttribute('role','button');prior.setAttribute('tabindex','0');
          prior.setAttribute('aria-label',tr('Velg boks ','Select box ')+el.textContent);
        }
      });
      // Preserve direct editing when an arrow passes behind its text label.
      // The SVG hit paths stay above boxes, but editable labels remain topmost.
      svg.querySelectorAll('text[data-canvas-slot]').forEach(label=>svg.appendChild(label));
    }
    if(current.kind==='uml-class' || current.kind==='uml-usecase-advanced'){
      const attach=(css,prefix)=>svg.querySelectorAll(css).forEach((el,i)=>{
        el.dataset.dsRelation=prefix+':'+i;el.setAttribute('role','button');el.setAttribute('tabindex','0');
      });
      if(current.kind==='uml-class')attach('[data-uml-relation]','relation');
      else{attach('[data-uml-actor]','actorLink');attach('[data-uml-dependency="include"]','includeLink');attach('[data-uml-dependency="extend"]','extendLink');}
    }
    if(current.kind==='process'){
      // SVG text hit-testing is unreliable in WebKit. The painted step box is a
      // stable, larger pointer and keyboard target; text remains directly editable.
      svg.querySelectorAll('text[data-canvas-slot^="items:"]').forEach(text=>{
        let shape=text.previousElementSibling;
        while(shape && shape.tagName.toLowerCase()!=='rect')shape=shape.previousElementSibling;
        if(!shape || shape.hasAttribute('data-ds-item'))return;
        shape.dataset.dsItem=text.dataset.canvasSlot;
        shape.setAttribute('role','button');shape.setAttribute('tabindex','0');
        shape.setAttribute('aria-label',tr('Velg steg ','Select step ')+text.textContent);
      });
    }
    syncSelectionHighlight();
  }
  // Changing selection must not remove/recreate SVG hit paths during pointerdown.
  function syncSelectionHighlight(){
    const svg=rendered.querySelector('svg');if(!svg)return;
    svg.querySelectorAll('[data-canvas-slot],[data-ds-item],[data-ds-region],[data-ds-set],[data-ds-node],[data-ds-edge],[data-ds-relation]').forEach(el=>{
      const id=el.dataset.canvasSlot ?? el.dataset.dsItem ?? (el.dataset.dsRegion!==undefined?'items:'+el.dataset.dsRegion:
        el.dataset.dsSet!==undefined?'set:'+el.dataset.dsSet:
        el.dataset.dsNode ?? el.dataset.dsRelation ?? (el.dataset.dsEdge!==undefined?'edges:'+el.dataset.dsEdge:null));
      el.classList.toggle('ds-selected',!!selection && id===selection);
    });
  }
  function refreshToolbar() {
    const g=current;
    panel.hidden=!g||g.kind==='architecture';
    if(!g || g.kind==='architecture'){if(canvasHint)canvasHint.textContent=originalHint;return;}
    if(canvasHint)canvasHint.textContent=graphs.has(g.kind)
      ? tr('Velg bokser i diagrammet. Koble, slett og angre med verktøyene under.', 'Select boxes in the diagram. Connect, delete and undo below.')
      : tr('Klikk tekst for å redigere, eller velg et element og bruk verktøyene.', 'Click text to edit, or select an item and use the tools.');
    if(g.kind==='mindmap'){
      // Reuse the tested native Add branch button inside the unified action row.
      const nativeAdd=byId('canvas-add');
      nativeAdd.classList.add('ds-tool-button');
      if(nativeAdd.parentElement!==row)row.insertBefore(nativeAdd,row.firstChild);
      nativeAdd.hidden=false;
    }
    if(selection && !selection.startsWith('set:') && !slots().some(slot=>slot.id===selection))selection=null;
    if(selection?.startsWith('set:') && (g.kind!=='venn'||Number(selection.slice(4))>=(g.sets===3?3:2)))selection=null;
    const chosen=selectedSlot();
    selectionNotice.textContent=selection
      ? tr('Valgt: ','Selected: ')+(selection.startsWith('set:')?tr('Sett ','Set ')+(Number(selection.slice(4))+1):(chosen?.value||tr('Element','Element')))
      : tr('Klikk et element i diagrammet for å velge det.', 'Click an element in the diagram to select it.');
    const h=histories(g.kind);undo.disabled=!h.undo.length;redo.disabled=!h.redo.length;
    connect.hidden=g.kind==='venn'||!connectOptions(g.kind).length;
    connect.textContent=graphs.has(g.kind)?tr('Koble bokser','Connect boxes'):tr('Relasjon / flytt','Relation / move');
    connect.setAttribute('aria-pressed',String(Boolean(graphConnectMode)));
    add.hidden=g.kind==='mindmap'||!addOptions(g.kind).length;
    add.disabled=g.kind==='venn' && g.sets===3;
    add.textContent=g.kind==='venn'?tr('Legg til sirkel','Add circle'):tr('Legg til','Add');
    remove.disabled=!selection;
    rename.disabled=!chosen;
    if(form.dataset.diagramKind && form.dataset.diagramKind!==g.kind)form.hidden=true;
    syncSelectionHighlight();
  }
  // Selection comes from the actual diagram, not a global element dropdown.
  function onElement(target) {
    const el=target?.closest?.('[data-canvas-slot],[data-ds-item],[data-ds-region],[data-ds-set],[data-ds-node],[data-ds-edge],[data-ds-relation]');
    if(!el)return null;
    return el.dataset.canvasSlot ?? el.dataset.dsItem ?? (el.dataset.dsRegion!==undefined?'items:'+el.dataset.dsRegion:
      el.dataset.dsSet!==undefined?'set:'+el.dataset.dsSet:
      el.dataset.dsNode ?? el.dataset.dsRelation ?? (el.dataset.dsEdge!==undefined?'edges:'+el.dataset.dsEdge:null));
  }
  rendered.addEventListener('pointerdown', event=>{
    if(current?.kind==='architecture'||event.button!==0)return;
    const chosen=onElement(event.target);
    if(chosen){selection=chosen;refreshToolbar();}
  },true);
  rendered.addEventListener('click',event=>{
    if(current?.kind==='architecture')return;
    const el=event.target.closest?.('[data-ds-region],[data-ds-set],[data-ds-node],[data-ds-item],[data-ds-edge],[data-ds-relation],[data-canvas-slot]');
    if(!el)return;
    const chosen=onElement(el);
    if(graphConnectMode && graphs.has(current.kind)){
      event.preventDefault();event.stopImmediatePropagation();
      if(!chosen?.startsWith('nodes:'))return;
      const index=Number(chosen.slice(6)),node=current.nodes[index];
      if(!node)return;
      if(graphConnectMode===true)graphConnectMode=node.id;
      else if(graphConnectMode===node.id){notice(tr('Velg en annen boks.', 'Choose another box.'),true);}
      else {
        const from=graphConnectMode;graphConnectMode=false;
        try{commit(g=>addRelation(g,'edge',{from,to:node.id,label:''}));selection=null;}catch(err){notice(err.message||String(err),true);}
      }
      refreshToolbar();return;
    }
    if(el.dataset.dsRegion!==undefined){
      event.preventDefault();event.stopImmediatePropagation();
      selection=chosen;refreshToolbar();showCanvasEditor(chosen);return;
    }
    if(el.dataset.dsSet!==undefined || el.dataset.dsNode!==undefined || el.dataset.dsItem!==undefined || el.dataset.dsEdge!==undefined || el.dataset.dsRelation!==undefined){
      event.preventDefault();event.stopImmediatePropagation();
      selection=chosen;refreshToolbar();
      if(el.dataset.dsEdge!==undefined)notice(tr('Pil valgt. Bruk Slett for å fjerne akkurat denne pilen.', 'Arrow selected. Delete removes only this arrow.'));
    }
  },true);
  rendered.addEventListener('keydown',event=>{
    if(!['Enter',' '].includes(event.key))return;
    const id=onElement(event.target);
    if(!id || event.target.dataset.canvasSlot!==undefined)return;
    event.preventDefault();event.target.click();
  },true);
  const nativeDelete=deleteContent;
  deleteContent=function(g,id){
    if(g.kind==='venn' && id.startsWith('set:')){
      if(g.sets!==3)throw Error(tr('Et Venn-diagram må ha minst to sett.', 'Venn needs at least two sets.'));
      g.sets=2;g.items=[g.items[0],g.items[6]||tr('Felles','Shared'),g.items[1]];
      if(g.positions)g.positions=g.positions.slice(0,2);
      return;
    }
    return nativeDelete(g,id);
  };
  function fieldsFor(g,action,subtype) {
    const itemChoices=slots().map(s=>[s.id,s.value||s.id]);
    const nodeChoices=g.nodes?.map(n=>[n.id,n.label])||[];
    const actorChoices=g.actors?.map(n=>[n,n])||[];
    const caseChoices=g.useCases?.map(n=>[n,n])||[];
    const classChoices=g.classes?.map((c,i)=>[String(i),c.name])||[];
    const laneChoices=g.lanes?.map(n=>[n,n])||[];
    const columnChoices=g.columns?.map((c,i)=>[String(i),c.title])||[];
    if(action==='delete')return [{id:'target',label:tr('Slett element','Delete item'),choices:itemChoices,default:selection}];
    if(action==='connect'){
      if (graphs.has(g.kind))return [{id:'from',label:tr('Fra','From'),choices:nodeChoices},{id:'to',label:tr('Til','To'),choices:nodeChoices},{id:'label',label:tr('Piltekst (valgfritt)','Arrow label (optional)'),max:14}];
      if(g.kind==='sequence') return [{id:'from',label:tr('Fra','From'),choices:actorChoices},{id:'to',label:tr('Til','To'),choices:actorChoices},{id:'label',label:tr('Melding','Message'),max:34,required:true}];
      if(g.kind==='uml-class')return [{id:'from',label:tr('Fra klasse','From class'),choices:classChoices},{id:'to',label:tr('Til klasse','To class'),choices:classChoices},{id:'type',label:tr('Relasjon','Relation'),choices:[['-->','association'],['--|>','inheritance'],['--*','composition'],['--o','aggregation'],['--','link']]},{id:'label',label:tr('Etikett (valgfritt)','Optional label'),max:24}];
      if(g.kind==='uml-usecase-advanced')return subtype==='association'
        ?[{id:'from',label:tr('Aktør','Actor'),choices:actorChoices},{id:'to',label:tr('Brukstilfelle','Use case'),choices:caseChoices}]
        : subtype==='include'||subtype==='extend'
        ?[{id:'from',label:tr('Fra','From'),choices:caseChoices},{id:'to',label:tr('Til','To'),choices:caseChoices}]:[];
      if(g.kind==='venn')return [{id:'target',label:tr('Overlapp','Overlap'),choices:itemChoices.filter(([id])=> g.sets === 3 ? !['items:0','items:1','items:2'].includes(id) : id==='items:1')},
        {id:'label',label:tr('Etikett for overlapp','Overlap label'),max:28,required:true}];
      if(g.kind==='quadrant')return [{id:'target',label:tr('Punkt','Point'),choices:itemChoices},{id:'x',label:tr('Effekt (0–100)','Impact (0–100)'),value:50,type:'number'},{id:'y',label:tr('Innsats (0–100)','Effort (0–100)'),value:50,type:'number'}];
      if(g.kind==='swimlane')return [{id:'target',label:tr('Oppgave','Task'),choices:itemChoices.filter(([id])=>id.startsWith('task:'))},{id:'lane',label:tr('Ansvarsbane','Lane'),choices:laneChoices}];
      if(g.kind==='kanban'||g.kind==='comparison')return [{id:'target',label:tr('Kort','Card'),choices:itemChoices.filter(([id])=>id.startsWith('item:'))},{id:'column',label:tr('Ny kolonne','New column'),choices:columnChoices}];
      if(g.kind==='uml-usecase')return [{id:'target',label:tr('Brukstilfelle','Use case'),choices:itemChoices.filter(([id])=>/(?:leftCases|rightCases|sharedCases):/.test(id))},{id:'area',label:tr('Ny gruppe','New group'),choices:[['leftCases',tr('Venstre','Left')],['rightCases',tr('Høyre','Right')],['sharedCases',tr('Felles','Shared')]]}];
      if(subtype==='reorder')return [{id:'target',label:tr('Element','Item'),choices:itemChoices.filter(([id])=>g.kind==='timeline'?id.startsWith('time:'):id.startsWith('items:'))},{id:'direction',label:tr('Flytt','Move'),choices:[['up',tr('Opp','Up')],['down',tr('Ned','Down')]]}];
    }
    if(g.kind==='venn') return subtype==='region'
      ? [{id:'target',label:tr('Region','Region'),choices:itemChoices},{id:'label',label:tr('Etikett','Label'),max:28,required:true}]
      : [];
    const name={id:'name',label:tr('Navn / tekst','Name / text'),max:46,required:true};
    if(graphs.has(g.kind)||itemKinds.has(g.kind))return [name];
    switch(g.kind){
      case 'timeline':return [{id:'when',label:tr('Tidspunkt','When'),required:true,max:24},{id:'name',label:tr('Hendelse','Event'),required:true,max:38}];
      case 'sequence':return [{id:'from',label:tr('Fra','From'),choices:(g.actors||[]).map(x=>[x,x])},{id:'to',label:tr('Til','To'),choices:(g.actors||[]).map(x=>[x,x])},{id:'name',label:tr('Melding','Message'),required:true,max:34}];
      case 'uml-usecase':return [name,{id:'area',label:tr('Område','Area'),choices:[['leftCases',tr('Venstre','Left')],['rightCases',tr('Høyre','Right')],['sharedCases',tr('Felles','Shared')]]}];
      case 'uml-usecase-advanced':return [name, {id:'link',label:tr('Koble til','Connect to'),choices:subtype==='actor'?caseChoices:actorChoices}];
      case 'uml-class':return subtype==='class'?[name]:[{id:'owner',label:tr('Klasse','Class'),choices:classChoices},name];
      case 'quadrant':return [name,{id:'x',label:tr('Effekt (0–100)','Impact (0–100)'),type:'number',value:50},{id:'y',label:tr('Innsats (0–100)','Effort (0–100)'),type:'number',value:50}];
      case 'swimlane':return subtype==='lane'?[{id:'lane',label:tr('Ny ansvarsbane','New lane'),required:true,max:20},name]:[{id:'lane',label:tr('Ansvarsbane','Lane'),choices:laneChoices},name];
      case 'kanban':return subtype==='column'?[name]:[{id:'column',label:tr('Kolonne','Column'),choices:columnChoices},name];
      case 'comparison':return [{id:'column',label:tr('Alternativ','Alternative'),choices:columnChoices},name];
      default:return [name];
    }
  }
  function control(spec, root) {
    const label=document.createElement('label');label.htmlFor='ds-field-'+spec.id;label.textContent=spec.label;
    const el=spec.choices ? document.createElement('select') : document.createElement('input');
    el.id=label.htmlFor;el.name=spec.id;el.required=!!spec.required;
    if(spec.choices){ for(const [value,text] of spec.choices)el.appendChild(makeOption(value,text)); }
    else { el.type=spec.type||'text';el.value=String(spec.value??'');el.maxLength=spec.max||46; if(spec.type==='number'){el.min='0';el.max='100';el.step='1';} }
    if(spec.default!==undefined)el.value=spec.default;
    root.append(label,el);
  }
  function openForm(action) {
    if(!current)return;
    closeCanvasEditor();
    const kind=current.kind;
    const opts=action==='add'?addOptions(kind):action==='connect'?connectOptions(kind):[[action,action]];
    if(!opts.length)return;
    form.replaceChildren();form.hidden=false;form.dataset.diagramKind=kind;
    const title=document.createElement('strong');title.textContent=action==='add'?tr('Legg til','Add'):action==='connect'?tr('Koble eller rediger','Connect or edit'):tr('Slett valgt element','Delete selected item');form.appendChild(title);
    const kindSelect=document.createElement('select');kindSelect.id='ds-action-kind';
    if(opts.length>1){const typeLabel=document.createElement('label');typeLabel.htmlFor=kindSelect.id;typeLabel.textContent=tr('Handling','Action');form.appendChild(typeLabel);opts.forEach(([value,label])=>kindSelect.appendChild(makeOption(value,label)));form.appendChild(kindSelect);}
    else kindSelect.appendChild(makeOption(opts[0][0],opts[0][1]));
    const holder=document.createElement('div');holder.className='ds-enhance-fields';form.appendChild(holder);
    const controls=document.createElement('div');controls.className='ds-enhance-actions';
    const save=btn('ds-action-save',tr('Bruk','Apply'),controls,()=>{});save.type='submit';
    btn('ds-action-cancel',tr('Avbryt','Cancel'),controls,()=>{form.hidden=true;});form.appendChild(controls);
    const update=()=>{
      holder.replaceChildren();
      const specs=fieldsFor(current,action,kindSelect.value);
      specs.forEach(spec=>control(spec,holder));
    };
    kindSelect.addEventListener('change',update);update();
    form.onsubmit=event=>{
      event.preventDefault();
      try{
        const values=Object.fromEntries([...new FormData(form).entries()].map(([k,v])=>[k,String(v)]));
        perform(action,kindSelect.value,values);form.hidden=true;refreshToolbar();
      }catch(err){notice(err.message||String(err),true);}
    };
    holder.querySelector('input,select')?.focus();
  }
  function addGraphNode(g,name) {
    const label=uniqueGraphName(g,name);
    if(g.nodes.length>=9)throw Error(tr('Maks 9 bokser.', 'Maximum 9 boxes.'));
    const id='n'+g.nodes.length;g.nodes.push({id,label,type:''});
    if(g.kind==='tree'){
      const selected=selection?.startsWith('nodes:')?g.nodes[Number(selection.slice(6))]:g.nodes[0];
      g.edges.push({from:(selected||g.nodes[0]).id,to:id,label:''});
    }
  }
  function addContent(g,type,v) {
    const name=trim(v.name);
    if(graphs.has(g.kind))return addGraphNode(g,name);
    if(['process','cycle','layers'].includes(g.kind)) {g.items.push(name);return;}
    switch(g.kind){
      case 'mindmap':g.items.push(name);break;
      case 'venn':
        if(type==='set') {
          g.sets=g.sets===3?2:3;
          g.items=g.sets===3?[g.items[0],g.items[2],tr('Kun C','C only'),'','','',g.items[1]]:
            [g.items[0],g.items[6]||tr('Felles','Shared'),g.items[1]];
          if(g.positions)g.positions=g.sets===3?[...g.positions,[450,425]]:g.positions.slice(0,2);
        }else {const i=Number(v.target?.split(':')[1]);if(!Number.isInteger(i))throw Error('Select a region.');g.items[i]=trim(v.label);}
        break;
      case 'timeline':g.items.push({when:trim(v.when),what:name});break;
      case 'sequence':g.events.push({from:v.from,to:v.to,message:name});g.actors=[...new Set(g.events.flatMap(e=>[e.from,e.to]))];break;
      case 'uml-usecase':g[v.area].push(name);break;
      case 'uml-usecase-advanced':
        if(type==='actor') {g.actors.push(name);g.actorLinks.push({from:name,to:v.link});}
        else {g.useCases.push(name);g.actorLinks.push({from:v.link,to:name});}break;
      case 'uml-class':
        if(type==='class')g.classes.push({name,members:[]});
        else g.classes[Number(v.owner)].members.push(name);break;
      case 'quadrant':g.items.push({name,x:num(v.x),y:num(v.y)});break;
      case 'swimlane':
        if(type==='lane'){g.lanes.push(v.lane);g.items.push({lane:v.lane,task:name});}
        else g.items.push({lane:v.lane,task:name});break;
      case 'kanban':
        if(type==='column')g.columns.push({title:name,items:[tr('Ny oppgave','New task')]});
        else g.columns[Number(v.column)].items.push(name);break;
      case 'comparison':g.columns[Number(v.column)].items.push(name);break;
      default:throw Error('Unsupported diagram type.');
    }
  }
  function addRelation(g,type,v) {
    if(graphs.has(g.kind)){
      if(v.from===v.to)throw Error(tr('Velg to forskjellige bokser.','Choose different boxes.'));
      if(g.edges.some(e=>e.from===v.from&&e.to===v.to))throw Error(tr('Koblingen finnes allerede.','Connection already exists.'));
      if(g.kind==='tree' && g.edges.some(e=>e.to===v.to))throw Error(tr('Barnet har allerede en forelder.', 'This child already has a parent.'));
      g.edges.push({from:v.from,to:v.to,label:trim(v.label)});return;
    }
    switch(g.kind){
      case 'sequence':g.events.push({from:v.from,to:v.to,message:trim(v.label)});g.actors=[...new Set(g.events.flatMap(e=>[e.from,e.to]))];break;
      case 'uml-class':g.relations.push({from:g.classes[Number(v.from)].name,to:g.classes[Number(v.to)].name,type:v.type,label:trim(v.label)});break;
      case 'uml-usecase-advanced':
        if(type==='association')g.actorLinks.push({from:v.from,to:v.to});
        else g[type==='include'?'includeLinks':'extendLinks'].push({from:v.from,to:v.to});break;
      case 'venn':{
        const i=Number(v.target.split(':')[1]);g.items[i]=trim(v.label);break;
      }
      case 'quadrant':{const index=Number(v.target.split(':')[1]);g.items[index].x=num(v.x);g.items[index].y=num(v.y);break;}
      case 'swimlane':{const i=Number(v.target.split(':')[1]);g.items[i].lane=v.lane;g.lanes=[...new Set(g.items.map(item=>item.lane))];break;}
      case 'kanban':case 'comparison':{
        const [_,i,j]=v.target.split(':');const value=g.columns[Number(i)].items.splice(Number(j),1)[0];g.columns[Number(v.column)].items.push(value);break;
      }
      case 'uml-usecase':{
        const [area,i]=v.target.split(':');const value=g[area].splice(Number(i),1)[0];g[v.area].push(value);break;
      }
      case 'process':case 'cycle':case 'layers':case 'timeline':case 'mindmap':{
        const i=Number(v.target.split(':')[1]),j=i+(v.direction==='down'?1:-1);
        if(j>=0&&j<g.items.length)[g.items[i],g.items[j]]=[g.items[j],g.items[i]];
        break;
      }
      default:throw Error('Unsupported connection/relationship.');
    }
  }
  function deleteContent(g, id) {
    const [part,first,second]=id.split(':'),i=Number(first),j=Number(second);
    if(graphs.has(g.kind)){
      if(part==='nodes'){
        if(g.nodes.length<=2)throw Error(tr('Minst to bokser må beholdes.', 'Keep at least two boxes.'));
        const old=g.nodes[i]?.id;if(!old)throw Error('Invalid box.');
        if(g.kind==='tree' && !g.edges.some(e=>e.to===old))
          throw Error(tr('Roten i hierarkiet må beholdes.', 'The tree root must be kept.'));
        g.nodes.splice(i,1);g.edges=g.edges.filter(e=>e.from!==old&&e.to!==old);
        const renames=Object.fromEntries(g.nodes.map((n,k)=>[n.id,'n'+k]));
        g.nodes.forEach((n,k)=>{n.id='n'+k;});g.edges.forEach(e=>{e.from=renames[e.from];e.to=renames[e.to];});
      }else if(part==='edges')g.edges.splice(i,1);
      else throw Error(tr('Velg en boks eller pil.', 'Select a box or arrow.'));
      return;
    }
    if(part==='center'||part==='leftActor'||part==='rightActor'||part==='system')
      throw Error(tr('Dette elementet må beholdes, men kan endres.', 'This item is required, but can be renamed.'));
    switch(g.kind){
      case 'process':case 'cycle':case 'layers':case 'mindmap':
        if(g.items.length<=minItems(g.kind))throw Error(tr('Minimum antall elementer nådd.', 'Minimum number of elements reached.'));
        g.items.splice(i,1);break;
      case 'venn':
        if(g.sets===3&&![0,1,2,6].includes(i))g.items[i]='';
        else throw Error(tr('Regionen er en del av Venn-diagrammet. Endre etiketten, eller bytt antall sett.', 'This region is structural. Edit its label or change the set count.'));
        break;
      case 'timeline':case 'quadrant':g.items.splice(i,1);break;
      case 'sequence':
        if(part==='message')g.events.splice(i,1);
        else if(part==='actor')g.events=g.events.filter(e=>e.from!==g.actors[i]&&e.to!==g.actors[i]);
        g.actors=[...new Set(g.events.flatMap(e=>[e.from,e.to]))];break;
      case 'uml-usecase':g[part].splice(i,1);break;
      case 'uml-usecase-advanced':
        if(part==='actorLink'){g.actorLinks.splice(i,1);break;}
        if(part==='includeLink'){g.includeLinks.splice(i,1);break;}
        if(part==='extendLink'){g.extendLinks.splice(i,1);break;}
        if(part==='actor'){
          const actor=g.actors.splice(i,1)[0];g.actorLinks=g.actorLinks.filter(r=>r.from!==actor);
        }else if(part==='case'){
          const use=g.useCases.splice(i,1)[0];
          g.actorLinks=g.actorLinks.filter(r=>r.to!==use);
          g.includeLinks=g.includeLinks.filter(r=>r.from!==use&&r.to!==use);
          g.extendLinks=g.extendLinks.filter(r=>r.from!==use&&r.to!==use);
        }break;
      case 'uml-class':
        if(part==='class'){
          const name=g.classes.splice(i,1)[0].name;g.relations=g.relations.filter(r=>r.from!==name&&r.to!==name);
        }else if(part==='member')g.classes[i].members.splice(j,1);
        else if(part==='relation')g.relations.splice(i,1);
        break;
      case 'swimlane':
        if(part==='lane')g.items=g.items.filter(e=>e.lane!==g.lanes[i]);
        else if(part==='task')g.items.splice(i,1);
        g.lanes=[...new Set(g.items.map(e=>e.lane))];break;
      case 'kanban':case 'comparison':
        if(part==='column'){
          if(g.kind==='comparison')throw Error(tr('Sammenligning krever to alternativer.','Comparison requires two alternatives.'));
          g.columns.splice(i,1);
        }else if(part==='item')g.columns[i].items.splice(j,1);
        break;
      default:throw Error('Unknown item.');
    }
  }
  function perform(action,type,v) {
    commit(g=>{
      if(action==='add')addContent(g,type,v);
      else if(action==='connect')addRelation(g,type,v);
      else if(action==='delete')deleteContent(g,v.target);
      else throw Error('Unknown action.');
    });
  }
  // Pointer-based circle movement stays inside the SVG; no external inspector.
  rendered.addEventListener('pointerdown', event=>{
    const circle=event.target.closest?.('[data-ds-set]');
    if(current?.kind!=='venn'||!circle||event.button!==0)return;
    const index=Number(circle.dataset.dsSet);
    const svg=rendered.querySelector('svg'), rect=svg.getBoundingClientRect();
    vennDrag={index,startX:event.clientX,startY:event.clientY,scale:svg.viewBox.baseVal.width/rect.width,
      before:clone(current),moved:false};
    rendered.setPointerCapture(event.pointerId);
  },true);
  rendered.addEventListener('pointermove', event=>{
    if(!vennDrag || current?.kind!=='venn')return;
    const drag=vennDrag;
    const defaults=current.sets===3?[[365,340],[535,340],[450,425]]:[[340,275],[544,275]];
    const points=current.positions??defaults.map(pair=>[...pair]);
    const origin=drag.before.positions?.[drag.index] ?? defaults[drag.index];
    const dx=(event.clientX-drag.startX)*drag.scale,dy=(event.clientY-drag.startY)*drag.scale;
    if(Math.hypot(dx,dy)>3)drag.moved=true;
    points[drag.index]=[Math.round(Math.max(170,Math.min(720,origin[0]+dx))),Math.round(Math.max(160,Math.min(current.sets===3?520:350,origin[1]+dy)))];
    current.positions=points;
    drawCanvas();refreshToolbar();
  });
  rendered.addEventListener('pointerup',event=>{
    if(!vennDrag)return;
    const drag=vennDrag;vennDrag=null;
    if(rendered.hasPointerCapture(event.pointerId))rendered.releasePointerCapture(event.pointerId);
    if(drag.moved){pushHistory('venn',drag.before);notice(tr('Sirkel flyttet.', 'Circle moved.'));refreshToolbar();}
  });
  rendered.addEventListener('pointercancel',()=>{
    if(!vennDrag)return;current=vennDrag.before;vennDrag=null;drawCanvas();refreshToolbar();
  });
  rendered.addEventListener('keydown',event=>{
    if(current?.kind!=='venn'||!event.target.matches?.('[data-ds-set]')||!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(event.key))return;
    event.preventDefault();const i=Number(event.target.dataset.dsSet);
    const defaults=current.sets===3?[[365,340],[535,340],[450,425]]:[[340,275],[544,275]];
    const before=clone(current),points=current.positions??defaults.map(pair=>[...pair]);
    const dir={ArrowUp:[0,-10],ArrowDown:[0,10],ArrowLeft:[-10,0],ArrowRight:[10,0]}[event.key];
    points[i]=[points[i][0]+dir[0],points[i][1]+dir[1]];current.positions=points;
    pushHistory('venn',before);drawCanvas();refreshToolbar();
    rendered.querySelector(`[data-ds-set="${i}"]`)?.focus();
  },true);
  // Existing SVG was generated before this enhancement loaded. Re-render it once
  // so the same typography and region model apply to preview and exports.
  if (current) {
    internallyApplying=true;
    try { generate(); } finally { internallyApplying=false; }
  }
  refreshToolbar();
  syncZoom();
})();
