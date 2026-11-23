'use strict';
const $=id=>document.getElementById(id);
const E=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const normal=s=>s.trim().replace(/\s+/g,' ').toLocaleLowerCase('nb');
const upper=s=>s.charAt(0).toUpperCase()+s.slice(1);
const limit=(s,max=38)=>{let x=s.trim().replace(/[.\s]+$/g,'');if(!x||[...x].length>max)throw Error(`Tekst må ha 1–${max} tegn per element.`);return x};
const sep=s=>s.split(/[;,\n]+/).map(v=>v.trim()).filter(Boolean);
const body=s=>{const x=s.trim();const at=x.indexOf(':');return at>=0&&at<43&&x.indexOf('->')!==0&&!/[;\n]/.test(x.slice(0,at))?x.slice(at+1).trim():x};
const C={paper:'#f6f5f0',white:'#ffffff',ink:'#27323d',muted:'#647385',accent:'#8b1c1c',accentLight:'#f6e4e4',line:'#718295',rule:'#d1d6d4',green:'#477969'};
const DESIGNS=[
{id:'flowchart',name:'Flytskjema',why:'Vis beslutninger, alternativer og konsekvenser.',syntax:'Bruk A -> B; for grener: A -> B [Ja]; A -> C [Nei]. Spørsmål slutter på ?.',example:'Start -> Har brukeren tilgang?; Har brukeren tilgang? -> Vis innhold [Ja]; Har brukeren tilgang? -> Be om innlogging [Nei]; Vis innhold -> Slutt; Be om innlogging -> Slutt',group:'featured'},
{id:'process',name:'Prosess / steg',why:'Forklar rekkefølge, fremgangsmåter og arbeidsflyt.',syntax:'Skriv stegene i riktig rekkefølge, adskilt med komma.',example:'Prosess: Planlegg, Utfør, Kontroller, Forbedre',group:'featured'},
{id:'architecture',name:'Systemarkitektur',why:'Vis systemdeler og eksplisitte forbindelser.',syntax:'Bruk Noder: og Koblinger: for å beskrive typer og relasjoner, eller bruk A -> B. Kommalister oppretter ingen forbindelser.',example:'Noder: Frontend {Grensesnitt}, Backend {Tjeneste}, Database {Database}, Redis cache {Cache}\nKoblinger: Frontend -> Backend; Backend -> Database; Backend -> Redis cache',group:'featured'},
{id:'timeline',name:'Tidslinje',why:'Presenter hendelser, milepæler og utvikling over tid.',syntax:'Skriv «Tidspunkt | Hendelse» for hver hendelse, adskilt med semikolon.',example:'2024 | Idé; 2025 | Prototype; 2026 | Pilot; 2027 | Lansering',group:'featured'},
{id:'mindmap',name:'Tankekart',why:'Utforsk et tema, ideer og mulige delområder.',syntax:'Skriv «Hovedtema: Gren 1, Gren 2, Gren 3».',example:'Ny tjeneste: Målgruppe, Funksjoner, Sikkerhet, Design, Lansering',group:'featured'},
{id:'sequence',name:'Sekvensdiagram',why:'Forklar hvem som sender hva til hvem, i hvilken rekkefølge.',syntax:'Skriv «Avsender -> Mottaker: Melding» for hvert steg, adskilt med semikolon.',example:'Bruker -> Nettsted: Logg inn; Nettsted -> API: Valider; API -> Nettsted: Godkjent; Nettsted -> Bruker: Vis forsiden',group:'other'},
{id:'uml-usecase',name:'Enkel UML / brukstilfelle',why:'Vis roller og rettigheter med aktører på hver side og brukstilfeller i midten.',syntax:'Bruk «Venstre rolle | Høyre rolle | venstre handlinger | høyre handlinger | felles handlinger». De to siste er kommaseparerte lister, og felles handlinger er valgfritt.',example:'Bruker | Admin | Se innhold, Se egen profil | Administrer brukere, Endre rettigheter, Se rapporter | Logg inn',group:'other'},
{id:'uml-usecase-advanced',name:'UML use case (flere aktører)',why:'Vis flere aktører, brukstilfeller og include/extend-relasjoner.',syntax:'Bruk linjene «System:», «Actors:», «Use cases:», «Links:», og valgfritt «Include:» / «Extend:». I relasjonene brukes «Aktør -> Brukstilfelle» og «Fra -> Til».',example:'System: Portal\nActors: Gjest, Bruker, Admin\nUse cases: Logg inn, Se innhold, Se egen profil, Administrer brukere, Endre rettigheter\nLinks: Gjest -> Logg inn; Bruker -> Logg inn; Bruker -> Se innhold; Bruker -> Se egen profil; Admin -> Logg inn; Admin -> Administrer brukere; Admin -> Endre rettigheter\nInclude: Administrer brukere -> Logg inn; Endre rettigheter -> Logg inn\nExtend: Se egen profil -> Se innhold',group:'other'},
{id:'uml-class',name:'UML klassediagram',why:'Vis klasser, medlemmer og enkle relasjoner mellom dem.',syntax:'Skriv én klasse per linje som «Klasse: medlem, medlem». Start relasjoner med linjen «Relations:», og skriv deretter f.eks. «Admin --|> Bruker» (arv), «Del --* Helhet» (komposisjon), «Del --o Helhet» (aggregering) eller «Bruker --> Rolle : har».',example:'Bruker: +id:int, +navn:string, +loggInn()\nAdmin: +endreRettigheter(), +deaktiverBruker()\nRolle: +navn:string\nRelations:\nAdmin --|> Bruker\nBruker --> Rolle : har rolle',group:'other'},
{id:'uml-activity',name:'UML aktivitetsdiagram',why:'Vis aktivitet, beslutninger og start/slutt i UML-lignende flyt.',syntax:'Bruk eksplisitte forbindelser som «Start -> Aktivitet; Aktivitet -> Spørsmål?; Spørsmål? -> Neste [Ja]». Bruk «Slutt» for sluttpunkt.',example:'Start -> Registrer søknad; Registrer søknad -> Sjekk data?; Sjekk data? -> Godkjenn [Ja]; Sjekk data? -> Be om mer info [Nei]; Godkjenn -> Slutt; Be om mer info -> Slutt',group:'other'},
{id:'quadrant',name:'Prioriteringskvadrant',why:'Sammenlign tiltak etter effekt og innsats.',syntax:'Skriv «Navn | Effekt (0–100) | Innsats (0–100)» per tiltak.',example:'Forenkle skjema | 85 | 20; Ny app | 80 | 90; Hjelpeside | 50 | 15; Redesign | 35 | 70',group:'other'},
{id:'tree',name:'Hierarki / tre',why:'Vis kategorier, ansvar og over-/underordning.',syntax:'Skriv «Forelder -> Barn», med semikolon mellom relasjonene.',example:'Prosjekt -> Design; Prosjekt -> Utvikling; Design -> Skisser; Design -> Testing; Utvikling -> Frontend; Utvikling -> Backend',group:'other'},
{id:'swimlane',name:'Ansvarsbaner',why:'Vis hva ulike roller gjør i samme prosess.',syntax:'Skriv «Rolle | Aktivitet» i kronologisk rekkefølge.',example:'Kunde | Bestiller; Kundeservice | Kontrollerer; Lager | Pakker; Transport | Leverer; Kunde | Bekrefter mottak',group:'other'},
{id:'cycle',name:'Syklus / kretsløp',why:'Vis gjentatte prosesser der slutten leder til starten.',syntax:'Skriv 3–7 faser i rekkefølge, adskilt med komma.',example:'Forbedringssløyfe: Planlegg, Gjennomfør, Mål, Lær',group:'other'},
{id:'venn',name:'Venn-diagram',why:'Vis forskjeller og felles egenskaper.',syntax:'Skriv «Venstre tema | Fellesområde | Høyre tema».',example:'Design | Brukervennlighet | Teknologi',group:'other'},
{id:'kanban',name:'Kanban-tavle',why:'Fordel oppgaver på arbeidsstatuser.',syntax:'Skriv «Kolonne: Oppgave, Oppgave; Kolonne: Oppgave».',example:'Å gjøre: Planlegg, Skisser; Pågår: Kode, Test; Ferdig: Krav, Oppsett',group:'other'},
{id:'layers',name:'Lagmodell',why:'Vis nivåer, abstraksjon og oppbygning.',syntax:'Skriv lagene fra øverst til nederst, adskilt med komma.',example:'Arkitektur: Brukergrensesnitt, Tjenestelag, Domenelogikk, Datalag',group:'other'},
{id:'comparison',name:'Sammenligning',why:'Forklar to alternativer ved siden av hverandre.',syntax:'Skriv «Alternativ A: punkt, punkt; Alternativ B: punkt, punkt».',example:'Lokal løsning: Fungerer offline, Full kontroll; Skyløsning: Lett å dele, Krever internett',group:'other'},
{id:'state',name:'Tilstandsmaskin',why:'Vis tilstander og lovlige overganger, også tilbakeveier.',syntax:'Skriv «Tilstand A -> Tilstand B», adskilt med semikolon.',example:'Utkast -> Vurderes; Vurderes -> Godkjent; Vurderes -> Utkast; Godkjent -> Publisert',group:'other'}
];
const LANGUAGE = typeof document !== 'undefined' && document.documentElement.lang === 'en' ? 'en' : 'no';
const EN_DESIGNS = {
 flowchart:['Flowchart','Show decisions and alternative paths.','Use A -> B; for branches: A -> B [Yes]; A -> C [No]. End questions with ?.'],
 process:['Process / steps','Show steps in the order they happen.','Separate the steps with commas.'],
 architecture:['System architecture','Show systems, services and explicit connections.','Use Nodes: and Links: for node types and connections, or use A -> B. Comma lists do not imply links.'],
 timeline:['Timeline','Show events and milestones over time.','Use Year | Event for each milestone, separated by semicolons.'],
 mindmap:['Mind map','Explore ideas and related topics.','Use Topic: Branch 1, Branch 2.'],
 sequence:['Sequence diagram','Show who sends what to whom, and when.','Use Sender -> Recipient: Message, separated by semicolons.'],
 'uml-usecase':['Simple UML use case','Show who can do what in a system.','Use Left actor | Right actor | left actions | right actions | shared actions.'],
 'uml-usecase-advanced':['UML use case (multiple actors)','Connect actors, use cases and dependencies.','Use System:, Actors:, Use cases:, Links:, and optional Include:/Extend: lines.'],
 'uml-class':['UML class diagram','Show classes, properties and relationships.','Use Class: member, member. Add Relations: and arrows for relationships.'],
 'uml-activity':['UML activity diagram','Show actions, decisions and start/end.','Use Start -> Action; Action -> Question?; Question? -> Next [Yes].'],
 quadrant:['Priority matrix','Compare impact and effort.','Use Name | Impact (0–100) | Effort (0–100) for each item.'],
 tree:['Hierarchy / tree','Show parent and child relationships.','Use Parent -> Child, separated by semicolons.'],
 swimlane:['Swimlanes','Show responsibilities across a process.','Use Role | Activity in chronological order.'],
 cycle:['Cycle','Show an ongoing process.','Separate 3–7 stages with commas.'],
 venn:['Venn diagram','Compare similarities and differences.','Use Left topic | Shared traits | Right topic.'],
 kanban:['Kanban board','Group tasks by status.','Use Column: Task, Task; Next column: Task.'],
 layers:['Layers','Show the levels of a system.','List layers from top to bottom with commas.'],
 comparison:['Comparison','Compare two options side by side.','Use Option A: point, point; Option B: point, point.'],
 state:['State machine','Show states and transitions.','Use State A -> State B, separated by semicolons.']
};
const EN_EXAMPLES = {
 flowchart:'Start -> Has access?; Has access? -> Show content [Yes]; Has access? -> Sign in [No]; Show content -> End; Sign in -> End',
 process:'Process: Plan, Build, Test, Launch',
 architecture:'Nodes: Frontend {Interface}, Backend {Service}, Database {Database}, Redis cache {Cache}\nLinks: Frontend -> Backend; Backend -> Database; Backend -> Redis cache',
 timeline:'2024 | Idea; 2025 | Prototype; 2026 | Pilot; 2027 | Launch',
 mindmap:'New service: Audience, Features, Security, Design, Launch',
 sequence:'User -> Website: Sign in; Website -> API: Check; API -> Website: Approved; Website -> User: Show homepage',
 'uml-usecase':'User | Admin | View content, View profile | Manage accounts, Update roles, View reports | Sign in',
 'uml-usecase-advanced':'System: Portal\nActors: Guest, User, Admin\nUse cases: Sign in, View content, View profile, Manage users, Update permissions\nLinks: Guest -> Sign in; User -> Sign in; User -> View content; User -> View profile; Admin -> Sign in; Admin -> Manage users; Admin -> Update permissions\nInclude: Manage users -> Sign in; Update permissions -> Sign in\nExtend: View profile -> View content',
 'uml-class':'User: +id:int, +name:string, +signIn()\nAdmin: +changeRoles(), +deactivateUser()\nRole: +name:string\nRelations:\nAdmin --|> User\nUser --> Role : has',
 'uml-activity':'Start -> Register request; Register request -> Valid?; Valid? -> Approve [Yes]; Valid? -> Ask for details [No]; Approve -> End; Ask for details -> End',
 quadrant:'Improve form | 85 | 20; New app | 80 | 90; Help page | 50 | 15; Redesign | 35 | 70',
 tree:'Project -> Design; Project -> Development; Design -> Sketches; Design -> Tests; Development -> Frontend; Development -> Backend',
 swimlane:'Customer | Orders; Support | Confirms; Warehouse | Packs; Shipping | Delivers; Customer | Receives',
 cycle:'Improvement: Plan, Do, Measure, Learn',
 venn:'Design | Accessibility | Technology',
 kanban:'To do: Plan, Sketch; In progress: Code, Test; Done: Requirements, Setup',
 layers:'Architecture: Interface, Services, Domain, Data',
 comparison:'Local: Works offline, Full control; Cloud: Easy sharing, Internet required',
 state:'Draft -> Review; Review -> Approved; Review -> Draft; Approved -> Published'
};
if(LANGUAGE==='en') for(const design of DESIGNS){const values=EN_DESIGNS[design.id];if(values){[design.name,design.why,design.syntax]=values;design.example=EN_EXAMPLES[design.id];}}

const ui=(no,en)=>LANGUAGE==='en'?en:no;
function englishError(message){
 const exact={
  'Skriv inn en beskrivelse.':'Enter some content first.',
  'Denne typen krever forbindelser med -> (se eksempelet).':'Use -> to connect items, as in the example.',
  'Bruk «A -> B; B -> C».':'Use A -> B; B -> C.',
  'Ukjent diagramtype.':'Unknown diagram type.',
  'Syklus ikke støttet her. Velg «Tilstandsmaskin» for overganger som går tilbake.':'Cycles are not supported here. Choose State machine for return paths.'
 };
 if(exact[message]) return exact[message];
 if(/2–9 unike elementer/.test(message)) return 'Enter 2–9 different items.';
 if(/Tekst må ha/.test(message)) return 'Each item needs a short label (up to 38 characters).';
 if(/Maks 12 forbindelser/.test(message)) return 'Use up to 12 connections.';
 return 'Check the input format shown above and try again.';
}
const getDesign=id=>DESIGNS.find(d=>d.id===id)||DESIGNS[2];
// Architecture annotations use {type}; connection labels retain the existing [label] syntax.
function graphInput(source,kind,allowCycles=false){
 const text=kind==='architecture' && /^(?:Nodes|Noder):/i.test(source.trim()) ? source.trim() : body(source),nodes=[],edges=[],ids=new Map();
 const add=raw=>{
  const match=kind==='architecture'?raw.trim().match(/^(.*?)\s*\{([^{}]{1,24})\}\s*$/):null;
  const label=limit(match?match[1]:raw),type=match?limit(match[2],24):'';
  if(kind==='architecture' && /[{},;\n]|(?:->|→)/.test(label))throw Error('Node names cannot contain commas, braces, arrows or semicolons.');
  const key=normal(label);
  if(!ids.has(key)){
   const id='n'+nodes.length;ids.set(key,id);
   nodes.push({id,label:upper(label),type});
  }else if(type){nodes.find(n=>n.id===ids.get(key)).type=type;}
  return ids.get(key);
 };
 const addEdge=(a,b,label='')=>{if(a!==b&&!edges.some(e=>e.from===a&&e.to===b))edges.push({from:a,to:b,label})};
 const readEdges=value=>{
  for(const clause of sep(value)){
   if(/^(?:->|→)|(?:->|→)$|(?:->|→)\s*(?:->|→)/.test(clause.trim()))throw Error(ui('Koblingen mangler en node før eller etter pilen.','A connection needs a node on both sides of the arrow.'));
   const parts=clause.split(/\s*(?:->|→)\s*/).filter(Boolean);
   if(parts.length<2)throw Error('Bruk «A -> B; B -> C».');
   const segments=parts.map(x=>{const m=x.match(/^(.*?)\s*\[([^\]]{1,14})\]\s*$/);return {name:m?m[1]:x,edgeLabel:m?m[2]:''}});
   for(let i=1;i<segments.length;i++)addEdge(add(segments[i-1].name),add(segments[i].name),segments[i].edgeLabel);
  }
 };
 const structured=kind==='architecture'&&/^(?:Nodes|Noder):/im.test(text);
 if(structured){
  const sections={};
  for(const line of text.split(/\r?\n/).map(v=>v.trim()).filter(Boolean)){
   const m=line.match(/^(Nodes|Noder|Links|Koblinger):\s*(.*)$/i);
   if(!m)throw Error('Bruk linjene Noder: og Koblinger:.');
   const key=/^(Nodes|Noder)$/i.test(m[1])?'nodes':'links';
   if(sections[key]!==undefined)throw Error('Bruk hver overskrift én gang.');
   sections[key]=m[2];
  }
  if(!sections.nodes)throw Error('Legg inn minst to noder.');
  const declared=new Set();
  for(const n of sep(sections.nodes)){
   const id=add(n);
   if(declared.has(id))throw Error(ui('Samme node er oppført flere ganger.','A node was listed more than once.'));
   declared.add(id);
  }
  if(sections.links)readEdges(sections.links);
 }else if(/(?:->|→)/.test(text))readEdges(text);
 else if(kind==='tree'||kind==='flowchart'||kind==='state')throw Error('Denne typen krever forbindelser med -> (se eksempelet).');
 else for(const name of sep(text.replace(/\s+og\s+|\s+and\s+/gi,',')))add(name);
 if(nodes.length<2||nodes.length>9)throw Error('Denne diagramtypen krever 2–9 unike elementer.');
 if(edges.length>12)throw Error('Maks 12 forbindelser. Del opp diagrammet.');
 if(!allowCycles && !graphIsAcyclic(nodes,edges))throw Error('Syklus ikke støttet her. Velg «Tilstandsmaskin» for overganger som går tilbake.');
 return {nodes,edges,inferred:false};
}
function graphIsAcyclic(nodes,edges){
 const indeg=Object.fromEntries(nodes.map(n=>[n.id,0]));
 const adj=Object.fromEntries(nodes.map(n=>[n.id,[]]));
 for(const e of edges){if(!(e.from in adj)||!(e.to in indeg))return false;indeg[e.to]++;adj[e.from].push(e.to);}
 const q=nodes.filter(n=>indeg[n.id]===0).map(n=>n.id);
 for(let i=0;i<q.length;i++)for(const to of adj[q[i]])if(--indeg[to]===0)q.push(to);
 return q.length===nodes.length;
}
// Editable text representation; keeps relationships independent from visual positions.
function serializeArchitecture(g){
 const item=n=>n.label+(n.type?' {'+n.type+'}':'');
 const labelById=Object.fromEntries(g.nodes.map(n=>[n.id,n.label]));
 const nodeLine=ui('Noder: ','Nodes: ')+g.nodes.map(item).join(', ');
 const edges=g.edges.map(e=>labelById[e.from]+' -> '+labelById[e.to]+(e.label?' ['+e.label+']':''));
 return nodeLine+'\n'+ui('Koblinger: ','Links: ')+edges.join('; ');
}

function validateProjectGraph(data){
 if(!data||data.format!=='diagramstudio-project'||data.version!==1||data.kind!=='architecture')throw Error('Unsupported Diagramstudio project.');
 if(!Array.isArray(data.nodes)||data.nodes.length<2||data.nodes.length>9||!Array.isArray(data.edges)||data.edges.length>12)throw Error('Invalid node or connection count.');
 const nodes=data.nodes.map((n,i)=>({id:'n'+i,label:upper(limit(String(n.label||''))),type:n.type?limit(String(n.type),24):''}));
 if(nodes.some(n=>/[{},;\n]|(?:->|→)/.test(n.label)||/[{}\n]/.test(n.type)))throw Error('Invalid node name or type.');
 if(new Set(nodes.map(n=>normal(n.label))).size!==nodes.length)throw Error('Duplicate node names.');
 const edges=data.edges.map(e=>({from:String(e.from),to:String(e.to),label:e.label?limit(String(e.label),14):''}));
 const ids=new Set(nodes.map(n=>n.id));
 if(edges.some(e=>!ids.has(e.from)||!ids.has(e.to)||e.from===e.to||/[;\n\[\]]/.test(e.label)))throw Error('Invalid connection.');
 if(new Set(edges.map(e=>e.from+'|'+e.to)).size!==edges.length||!graphIsAcyclic(nodes,edges))throw Error('Duplicate or cyclic connections.');
 const positions={};
 if(data.positions && typeof data.positions==='object' && !Array.isArray(data.positions))for(const n of nodes){
  const p=data.positions[n.id];if(!p)continue;
  if(!Number.isFinite(p.x)||!Number.isFinite(p.y)||p.x<0||p.x>2400||p.y<0||p.y>1800)throw Error('Invalid node position.');
  positions[n.id]={x:p.x,y:p.y};
 }
 return {kind:'architecture',nodes,edges,positions,inferred:false};
}
function parseSimpleUml(text){
 const parts=text.split('|').map(v=>v.trim());
 if(parts.length<4||parts.length>5)throw Error('Bruk «Venstre rolle | Høyre rolle | venstre handlinger | høyre handlinger | felles handlinger».');
 const [leftActor,rightActor,leftRaw,rightRaw,sharedRaw='']=parts;
 const leftCases=leftRaw.split(',').map(v=>v.trim()).filter(Boolean).map(v=>limit(v,28));
 const rightCases=rightRaw.split(',').map(v=>v.trim()).filter(Boolean).map(v=>limit(v,28));
 const sharedCases=sharedRaw.split(',').map(v=>v.trim()).filter(Boolean).map(v=>limit(v,28));
 if(!leftActor||!rightActor)throw Error('Skriv både venstre og høyre rolle.');
 if(!leftCases.length&&!rightCases.length&&!sharedCases.length)throw Error('Legg inn minst ett brukstilfelle.');
 if(leftCases.length>4||rightCases.length>4||sharedCases.length>3)throw Error('Bruk opptil 4 venstre, 4 høyre og 3 felles brukstilfeller.');
 return {kind:'uml-usecase',leftActor:limit(leftActor,18),rightActor:limit(rightActor,18),leftCases,rightCases,sharedCases};
}



function parseKeyValueLines(text){
 const lines=text.split(/\n+/).map(v=>v.trim()).filter(Boolean), out={};
 for(const line of lines){const m=line.match(/^([^:]+):\s*(.*)$/); if(!m) throw Error('Bruk felt som «Navn: verdi» på egne linjer.'); out[normal(m[1])]=m[2].trim();}
 return out;
}
function splitList(value,max=28){return value.split(',').map(v=>v.trim()).filter(Boolean).map(v=>limit(v,max));}
function parseArrowPairs(value,label){
 if(!value) return [];
 return value.split(/[;\n]+/).map(v=>v.trim()).filter(Boolean).map(clause=>{const m=clause.match(/^(.+?)\s*(?:->|→)\s*(.+)$/); if(!m) throw Error(`Bruk «Fra -> Til» i ${label}.`); return {from:limit(m[1],28),to:limit(m[2],28)};});
}
function parseUmlUsecaseAdvanced(text){
 const m=parseKeyValueLines(text), actors=splitList(m['actors']||'',18), useCases=splitList(m['use cases']||m['usecases']||m['cases']||'',28);
 const system=limit(m['system']||'System',24);
 if(actors.length<3||actors.length>6) throw Error('UML use case (flere aktører) krever 3–6 aktører.');
 if(useCases.length<3||useCases.length>10) throw Error('Bruk 3–10 brukstilfeller.');
 const actorSet=new Set(actors.map(normal)), caseSet=new Set(useCases.map(normal));
 if(actorSet.size!==actors.length||caseSet.size!==useCases.length) throw Error('Aktører og brukstilfeller må være unike.');
 const actorLinks=parseArrowPairs(m['links']||'', 'Links');
 const includeLinks=parseArrowPairs(m['include']||'', 'Include');
 const extendLinks=parseArrowPairs(m['extend']||'', 'Extend');
 const connected=new Set(), seen=new Set();
 for(const rel of actorLinks){
  const from=normal(rel.from),to=normal(rel.to),key=from+'|'+to;
  if(!actorSet.has(from)) throw Error(`Ukjent aktør i Links: ${rel.from}`);
  if(!caseSet.has(to)) throw Error(`Ukjent brukstilfelle i Links: ${rel.to}`);
  if(seen.has(key)) throw Error('Samme aktør og brukstilfelle er koblet flere ganger.');
  seen.add(key);connected.add(from);
 }
 for(const actor of actors) if(!connected.has(normal(actor))) throw Error(`Aktøren «${actor}» har ingen koblinger. Legg til en Links-relasjon.`);
 for(const [kind,relations] of [['Include',includeLinks],['Extend',extendLinks]])for(const rel of relations){
  const from=normal(rel.from),to=normal(rel.to),key=kind+'|'+from+'|'+to;
  if(!caseSet.has(from)||!caseSet.has(to)) throw Error('Include/Extend må peke mellom eksisterende brukstilfeller.');
  if(from===to) throw Error(`${kind}-relasjonen kan ikke peke til seg selv.`);
  if(seen.has(key)) throw Error(`Duplisert ${kind}-relasjon.`);
  seen.add(key);
 }
 return {kind:'uml-usecase-advanced',system,actors,useCases,actorLinks,includeLinks,extendLinks};
}
function parseUmlClass(text){
 const lines=text.split(/\n+/).map(v=>v.trim()).filter(Boolean), at=lines.findIndex(v=>/^relations\s*:/i.test(v));
 const classLines=at>=0?lines.slice(0,at):lines, relationLines=at>=0?lines.slice(at+1):[];
 const classes=classLines.map(line=>{const m=line.match(/^([^:]+?)(?::\s*(.*))?$/); if(!m) throw Error('Bruk «Klasse: medlem, medlem».'); return {name:limit(m[1],18), members:(m[2]?m[2].split(',').map(v=>v.trim()).filter(Boolean).map(v=>limit(v,28)):[])};});
 if(classes.length<2||classes.length>8) throw Error('Klassediagrammet krever 2–8 klasser.');
 const classSet=new Set(); for(const c of classes){const key=normal(c.name); if(classSet.has(key)) throw Error('Klassenavn må være unike.'); classSet.add(key);}
 const relations=relationLines.map(line=>{const m=line.match(/^(.+?)\s*(--\|>|--\*|--o|-->|--)\s*(.+?)(?:\s*:\s*(.+))?$/); if(!m) throw Error('Relasjoner må skrives som «A --|> B» eller «A --> B : tekst».'); const rel={from:limit(m[1],18), type:m[2], to:limit(m[3],18), label:m[4]?limit(m[4],24):''}; if(!classSet.has(normal(rel.from))||!classSet.has(normal(rel.to))) throw Error('Relasjoner må bruke eksisterende klassenavn.'); return rel;});
 return {kind:'uml-class',classes,relations};
}

function parseInput(source,kind){if(!source.trim())throw Error('Skriv inn en beskrivelse.');const text=source.trim();
 if(['architecture','flowchart','tree','state'].includes(kind))return {...graphInput(text,kind,kind==='state'),kind};
 if(['process','cycle','layers'].includes(kind)){const items=sep(body(text)).map(s=>limit(s,46));if(items.length<(kind==='cycle'?3:2)||items.length>(kind==='cycle'?7:8))throw Error(`Bruk ${kind==='cycle'?'3–7':'2–8'} elementer.`);return {kind,items};}
 if(kind==='timeline'){const items=sep(text).map(s=>{const parts=s.split('|').map(v=>v.trim());if(parts.length!==2)throw Error('Bruk «Tidspunkt | Hendelse», adskilt med semikolon.');return {when:limit(parts[0],24),what:limit(parts[1],38)}});if(items.length<2||items.length>8)throw Error('Bruk 2–8 hendelser.');return {kind,items};}
 if(kind==='mindmap'){const colon=text.indexOf(':');if(colon<1)throw Error('Bruk «Hovedtema: Gren 1, Gren 2».');const center=limit(text.slice(0,colon),28),items=sep(text.slice(colon+1)).map(v=>limit(v,28));if(items.length<2||items.length>8)throw Error('Bruk 2–8 grener.');return {kind,center,items};}
 if(kind==='sequence'){const events=sep(text).map(s=>{const m=s.match(/^(.+?)\s*(?:->|→)\s*(.+?)\s*:\s*(.+)$/);if(!m)throw Error('Bruk «Avsender -> Mottaker: Melding».');return {from:limit(m[1],19),to:limit(m[2],19),message:limit(m[3],34)}}),actors=[];events.forEach(e=>{for(const a of [e.from,e.to])if(!actors.includes(a))actors.push(a)});if(actors.length<2||actors.length>5||events.length<2||events.length>9)throw Error('Bruk 2–5 deltakere og 2–9 meldinger.');return {kind,events,actors};}
 if(kind==='uml-usecase')return parseSimpleUml(text);
 if(kind==='uml-usecase-advanced')return parseUmlUsecaseAdvanced(text);
 if(kind==='uml-class')return parseUmlClass(text);
 if(kind==='uml-activity')return {...graphInput(text,'flowchart',false),kind};
 if(kind==='quadrant'){const items=sep(text).map(s=>{const p=s.split('|').map(v=>v.trim());if(p.length!==3)throw Error('Bruk «Tiltak | Effekt | Innsats».');const x=Number(p[1]),y=Number(p[2]);if(!p[1]||!p[2]||!Number.isFinite(x)||!Number.isFinite(y)||x<0||x>100||y<0||y>100)throw Error('Effekt og innsats må være tall mellom 0 og 100.');return {name:limit(p[0],28),x,y}});if(items.length<2||items.length>8)throw Error('Bruk 2–8 tiltak.');return {kind,items};}
 if(kind==='swimlane'){const items=sep(text).map(s=>{const p=s.split('|').map(v=>v.trim());if(p.length!==2)throw Error('Bruk «Rolle | Aktivitet».');return {lane:limit(p[0],20),task:limit(p[1],28)}}),lanes=[...new Set(items.map(x=>x.lane))];if(items.length<2||items.length>8||lanes.length<2||lanes.length>5)throw Error('Bruk 2–8 aktiviteter fordelt på 2–5 roller.');return {kind,items,lanes};}
 if(kind==='venn'){const p=text.split('|').map(v=>v.trim());if(p.length!==3)throw Error('Bruk «Venstre tema | Fellestrekk | Høyre tema».');return {kind,items:p.map(x=>limit(x,28))};}
 if(kind==='kanban'||kind==='comparison'){const columns=text.split(/[;\n]+/).map(s=>s.trim()).filter(Boolean).map(s=>{const at=s.indexOf(':');if(at<1)throw Error('Bruk «Overskrift: punkt, punkt; Neste: punkt».');return {title:limit(s.slice(0,at),25),items:s.slice(at+1).split(',').map(v=>limit(v,32))}});const min=2,max=kind==='kanban'?4:2;if(columns.length<min||columns.length>max||columns.some(c=>!c.items.length||c.items.length>6))throw Error(kind==='kanban'?'Bruk 2–4 kolonner med 1–6 oppgaver hver.':'Bruk nøyaktig to alternativer med 1–6 punkter hver.');return {kind,columns};}
 throw Error('Ukjent diagramtype.');
}
function t(x,y,value,size=15,color=C.ink,anchor='start',extra=''){return `<text x="${x}" y="${y}" font-size="${size}" fill="${color}" text-anchor="${anchor}" ${extra}>${E(value)}</text>`}
function rect(x,y,w,h,fill=C.white,stroke=C.rule,r=7,strokeW=1.5){return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${strokeW}"/>`}
function path(d,color=C.line,dashed=false,width=1.7,arrow=true){return `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${dashed?'stroke-dasharray="5 4"':''} ${arrow?'marker-end="url(#arr)"':''}/>`}
function nodeLabel(s,max=30){const n=[...s];return n.length>max?n.slice(0,max-1).join('')+'…':s}
function sheet(kind,w,h,content,details=''){const id=E(getDesign(kind).name);return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-labelledby="diagramtitle diagramdesc" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><title id="diagramtitle">${id}</title><desc id="diagramdesc">${E(details||'Diagram tegnet av lokal JavaScript-generator.')}</desc><defs><marker id="arr" markerWidth="9" markerHeight="7" refX="8" refY="3.5" orient="auto"><polygon points="0 0,8 3.5,0 7" fill="${C.line}"/></marker><marker id="uml-dependency" markerWidth="9" markerHeight="9" refX="8" refY="4.5" orient="auto"><path d="M 0 0 L 8 4.5 L 0 9" stroke="${C.line}" stroke-width="1.4" fill="none"/></marker></defs><rect width="100%" height="100%" fill="${C.paper}"/>${t(42,49,getDesign(kind).name,30,C.ink,'start','font-family="Georgia,serif" font-style="italic"')}${t(43,73,'DIAGRAMSTUDIO · '+kind.toUpperCase(),10,C.muted,'start','letter-spacing="1.6" font-family="ui-monospace,monospace"')}${content}</svg>`}
// Keep the existing flowchart presentation unchanged.
function renderFlowchartLegacy(g){const {nodes,edges,kind}=g,indeg=Object.fromEntries(nodes.map(n=>[n.id,0])),out=Object.fromEntries(nodes.map(n=>[n.id,[]])),inc=Object.fromEntries(nodes.map(n=>[n.id,[]]));edges.forEach(e=>{indeg[e.to]++;out[e.from].push(e);inc[e.to].push(e)});const queue=nodes.filter(n=>!indeg[n.id]).map(n=>n.id),rank=Object.fromEntries(nodes.map(n=>[n.id,0]));for(let i=0;i<queue.length;i++)for(const e of out[queue[i]]){rank[e.to]=Math.max(rank[e.to],rank[e.from]+1);if(!--indeg[e.to])queue.push(e.to)};let cols=[];nodes.forEach(n=>(cols[rank[n.id]]??=[]).push(n));const maxRow=Math.max(...cols.map(c=>c.length)),boxW=188,boxH=76,stepX=256,stepY=140,w=Math.max(810,100+(cols.length-1)*stepX+boxW+70),h=Math.max(390,180+maxRow*boxH+(maxRow-1)*64);const pos={};cols.forEach((col,c)=>col.forEach((n,r)=>{const total=col.length*boxH+(col.length-1)*64,big=maxRow*boxH+(maxRow-1)*64;pos[n.id]={x:58+c*stepX,y:115+(big-total)/2+r*(boxH+64),w:boxW,h:boxH}}));
 const index={},idxIn={};nodes.forEach(n=>{out[n.id].sort((a,b)=>pos[a.to].y-pos[b.to].y).forEach((e,i)=>index[`${e.from}|${e.to}`]=[i,out[n.id].length]);inc[n.id].sort((a,b)=>pos[a.from].y-pos[b.from].y).forEach((e,i)=>idxIn[`${e.from}|${e.to}`]=[i,inc[n.id].length])});
 let lines='';for(const e of edges){const a=pos[e.from],b=pos[e.to],key=`${e.from}|${e.to}`,o=index[key],ii=idxIn[key],sx=a.x+a.w+(kind==='flowchart'&&nodes.find(n=>n.id===e.from).label.endsWith('?')?15:0),ex=b.x-(kind==='flowchart'&&nodes.find(n=>n.id===e.to).label.endsWith('?')?15:0),sy=a.y+a.h*(o[0]+1)/(o[1]+1),ey=b.y+b.h*(ii[0]+1)/(ii[1]+1),mid=(sx+ex)/2,sign=ey>sy?1:-1;
 const d=Math.abs(sy-ey)<1?`M ${sx} ${sy} H ${ex}`:`M ${sx} ${sy} H ${mid-9} Q ${mid} ${sy} ${mid} ${sy+sign*9} V ${ey-sign*9} Q ${mid} ${ey} ${mid+9} ${ey} H ${ex}`;lines+=path(d);if(e.label){const labelX=mid,labelY=Math.min(sy,ey)-10;lines+=rect(labelX-21,labelY-15,42,20,C.paper,'none',2,0)+t(labelX,labelY,e.label,11,C.accent,'middle')}}
 let boxes='';for(const n of nodes){const q=pos[n.id],decision=kind==='flowchart'&&n.label.endsWith('?'),focus=decision||/back|api|database|redis/i.test(n.label);if(decision){const cx=q.x+94,cy=q.y+38;boxes+=`<polygon points="${cx},${q.y-11} ${q.x+q.w+15},${cy} ${cx},${q.y+q.h+11} ${q.x-15},${cy}" fill="${C.accentLight}" stroke="${C.accent}" stroke-width="2"/>`+t(cx,cy+4,nodeLabel(n.label,22),12,C.ink,'middle','font-weight="700"')}else{boxes+=rect(q.x,q.y,q.w,q.h,C.white,focus?C.accent:C.ink,6,focus?2:1.4)+t(q.x+14,q.y+34,nodeLabel(n.label,25),[...n.label].length>22?12:15,focus?C.accent:C.ink,'start','font-weight="700"')+t(q.x+14,q.y+56,kind==='flowchart'?ui('HANDLING','ACTION'):ui('KOMPONENT','COMPONENT'),9,C.muted,'start','font-family="ui-monospace,monospace" letter-spacing=".9"')}}
 return sheet(kind,w,h,lines+boxes,`${nodes.length} noder og ${edges.length} forbindelser`)}
// A derived layout is only a starting point. Edited positions remain graph data.
function graphLayout(g){
 const {nodes,edges,kind}=g;
 const indeg=Object.fromEntries(nodes.map(n=>[n.id,0]));
 const out=Object.fromEntries(nodes.map(n=>[n.id,[]]));
 for(const e of edges){indeg[e.to]++;out[e.from].push(e.to);}
 const queue=nodes.filter(n=>!indeg[n.id]).map(n=>n.id),rank=Object.fromEntries(nodes.map(n=>[n.id,0]));
 for(let i=0;i<queue.length;i++)for(const to of out[queue[i]]){rank[to]=Math.max(rank[to],rank[queue[i]]+1);if(!--indeg[to])queue.push(to);}
 const cols=[];
 nodes.forEach((n,i)=>(cols[edges.length?rank[n.id]:Math.floor(i/2)]??=[]).push(n));
 const maxRow=Math.max(...cols.map(c=>c.length)),w=188,h=76,pos={};
 cols.forEach((col,c)=>col.forEach((n,r)=>{
  const total=col.length*h+(col.length-1)*64,big=maxRow*h+(maxRow-1)*64;
  pos[n.id]={x:58+c*256,y:115+(big-total)/2+r*(h+64),w,h};
 }));
 if(kind==='architecture'&&g.positions)for(const n of nodes){
  const override=g.positions[n.id];
  if(override&&Number.isFinite(override.x)&&Number.isFinite(override.y)){
   pos[n.id].x=Math.min(2400,Math.max(24,override.x));
   pos[n.id].y=Math.min(1800,Math.max(110,override.y));
  }
 }
 return {pos,w:Math.max(810,100+cols.length*256, ...Object.values(pos).map(p=>p.x+p.w+62)),h:Math.max(390,180+maxRow*h+(maxRow-1)*64,...Object.values(pos).map(p=>p.y+p.h+75))};
}
function routeGraphEdge(a,b){
 const ax=a.x+a.w/2,ay=a.y+a.h/2,bx=b.x+b.w/2,by=b.y+b.h/2;
 let sx,sy,ex,ey,d,lx,ly;
 if(b.x>a.x+a.w+12 || a.x>b.x+b.w+12){
  const forward=bx>ax;sx=forward?a.x+a.w:a.x;ex=forward?b.x:b.x+b.w;
  sy=ay;ey=by;const mid=(sx+ex)/2;
  d=Math.abs(sy-ey)<1?`M ${sx} ${sy} H ${ex}`:`M ${sx} ${sy} H ${mid} V ${ey} H ${ex}`;
  lx=mid;ly=(sy+ey)/2;
 }else{
  const downward=by>=ay;sx=ax;ex=bx;sy=downward?a.y+a.h:a.y;ey=downward?b.y:b.y+b.h;
  const mid=(sy+ey)/2;
  d=Math.abs(sx-ex)<1?`M ${sx} ${sy} V ${ey}`:`M ${sx} ${sy} V ${mid} H ${ex} V ${ey}`;
  lx=(sx+ex)/2;ly=mid;
 }
 return {d,lx,ly};
}
function renderGraph(g,interactive=false){
 const {nodes,edges,kind}=g,{pos,w,h}=graphLayout(g);
 let lines='';
 for(const [edgeIndex,e] of edges.entries()){
  const {d,lx,ly}=routeGraphEdge(pos[e.from],pos[e.to]);
  lines+=path(d);
  if(interactive&&kind==='architecture')lines+=`<path data-graph-edge-index="${edgeIndex}" d="${E(d)}" fill="none" stroke="transparent" stroke-width="12" pointer-events="stroke" role="button" tabindex="0" aria-label="${E(ui('Rediger pil','Edit arrow'))}"/>`;
  if(e.label){const width=Math.max(45,e.label.length*7+12);lines+=rect(lx-width/2,ly-17,width,20,C.paper,'none',2,0)+t(lx,ly-3,e.label,11,C.accent,'middle');}
 }
 let boxes='';
 for(const n of nodes){
  const q=pos[n.id],decision=kind==='flowchart'&&n.label.endsWith('?'),focus=decision||n.id==='n0';
  const named=kind==='architecture'&&interactive;
  if(named)boxes+=`<g data-graph-node="${E(n.id)}" role="button" tabindex="0" aria-label="${E(ui('Flytt eller rediger ','Move or edit ')+n.label)}">`;
  if(decision){const cx=q.x+94,cy=q.y+38;boxes+=`<polygon points="${cx},${q.y-11} ${q.x+q.w+15},${cy} ${cx},${q.y+q.h+11} ${q.x-15},${cy}" fill="${C.accentLight}" stroke="${C.accent}" stroke-width="2"/>`+t(cx,cy+4,nodeLabel(n.label,22),12,C.ink,'middle','font-weight="700"');}
  else{
   boxes+=rect(q.x,q.y,q.w,q.h,C.white,focus?C.accent:C.ink,6,focus?2:1.4)
    +t(q.x+14,q.y+34,nodeLabel(n.label,25),[...n.label].length>22?12:15,focus?C.accent:C.ink,'start','font-weight="700"');
   const subtitle=kind==='flowchart'?ui('HANDLING','ACTION'):String(n.type||'');
   if(subtitle)boxes+=t(q.x+14,q.y+56,nodeLabel(subtitle,26).toUpperCase(),9,C.muted,'start','font-family="ui-monospace,monospace" letter-spacing=".9"');
  }
  if(named)boxes+='</g>';
 }
 return sheet(kind,w,h,lines+boxes,`${nodes.length} noder og ${edges.length} forbindelser`);
}

function renderProcess(g){const n=g.items.length,w=Math.max(790,90+n*208),h=365,y=166,bw=174;let art='';for(let i=0;i<n;i++){let x=44+i*208;if(i<n-1)art+=path(`M ${x+bw} ${y+44} H ${x+207}`);art+=rect(x,y,bw,95,i===0?C.accentLight:C.white,i===0?C.accent:C.ink,7)+t(x+16,y+25,`0${i+1}`,13,C.accent,'start','font-family="ui-monospace,monospace" font-weight="700"')+t(x+16,y+63,nodeLabel(g.items[i],21),16,C.ink,'start','font-weight="700"')}return sheet(g.kind,w,h,art)}
function renderTimeline(g){const n=g.items.length,w=Math.max(820,100+n*220),h=370,y=224;let art=path(`M 60 ${y} H ${w-55}`,C.line,false,2.5,false);g.items.forEach((item,i)=>{const x=91+i*220;art+=`<circle cx="${x}" cy="${y}" r="8" fill="${i===0?C.accent:C.ink}" stroke="${C.paper}" stroke-width="3"/>`+t(x,y-71,item.when,14,C.accent,'middle','font-weight="700"')+t(x,y-41,nodeLabel(item.what,23),14,C.ink,'middle','font-weight="650"')+t(x,y+36,String(i+1).padStart(2,'0'),11,C.muted,'middle')});return sheet(g.kind,w,h,art)}
function renderMindmap(g){const n=g.items.length,w=950,h=Math.max(500,140+Math.ceil(n/2)*112),cx=475,cy=h/2+30;let art='',nodes='';g.items.forEach((item,i)=>{const side=i%2===0?-1:1,index=Math.floor(i/2),rows=Math.ceil(n/2),y=150+(index+.5)*((h-210)/rows),x=side===-1?60:692,ex=side===-1?x+200:x;art+=path(`M ${cx+side*108} ${cy} H ${cx+side*170} Q ${cx+side*196} ${cy} ${cx+side*196} ${y+32} H ${side===-1?ex:ex}`,C.line,false,1.6,false);nodes+=rect(x,y,198,62,C.white,i===0?C.accent:C.ink,7)+t(x+99,y+38,nodeLabel(item,23),15,C.ink,'middle','font-weight="650"')});art+=nodes+rect(cx-111,cy-44,222,88,C.accentLight,C.accent,8,2)+t(cx,cy+5,nodeLabel(g.center,21),18,C.ink,'middle','font-weight="750"');return sheet(g.kind,w,h,art)}
function renderSequence(g){const n=g.actors.length,w=Math.max(850,120+n*196),h=230+g.events.length*70,left=70,step=(w-140)/(n-1),xs=Object.fromEntries(g.actors.map((a,i)=>[a,left+i*step]));let art='';g.actors.forEach(a=>{const x=xs[a];art+=rect(x-81,112,162,50,C.white,C.ink,6)+t(x,142,nodeLabel(a,18),14,C.ink,'middle','font-weight="700"')+path(`M ${x} 162 V ${h-28}`,C.rule,true,1.3,false)});g.events.forEach((e,i)=>{const y=211+i*70,x1=xs[e.from],x2=xs[e.to],dir=x2>x1?1:-1;art+=path(`M ${x1} ${y} H ${x2}`,C.line,false,1.8,true)+rect((x1+x2)/2-82,y-27,164,20,C.paper,'none',2,0)+t((x1+x2)/2,y-12,nodeLabel(e.message,25),12,C.ink,'middle')});return sheet(g.kind,w,h,art)}
function renderQuadrant(g){const w=950,h=650,x=140,y=137,size=440,mid=size/2;let art=rect(x,y,size,size,C.white,C.rule,0)+`<rect x="${x+mid}" y="${y+mid}" width="${mid}" height="${mid}" fill="#f0f7ee"/><rect x="${x}" y="${y}" width="${mid}" height="${mid}" fill="#fcf2eb"/>`+path(`M ${x+mid} ${y} V ${y+size}`,C.rule,false,1,false)+path(`M ${x} ${y+mid} H ${x+size}`,C.rule,false,1,false)+t(x+13,y+25,'HØY INNSATS',11,C.muted)+t(x+mid+13,y+mid+25,'HØY EFFEKT',11,C.green)+t(x+size/2,y+size+48,'Effekt →',14,C.ink,'middle')+t(x-12,y-20,'↑ Innsats',14,C.ink);g.items.forEach((e,i)=>{const px=x+16+(e.x/100)*(size-32),py=y+size-16-(e.y/100)*(size-32),offset=(i%2? -1:1)*15;art+=`<circle cx="${px}" cy="${py}" r="7" fill="${C.accent}" stroke="${C.white}" stroke-width="2"/>`+rect(px+10,py+offset-18,Math.min(180,Math.max(85,e.name.length*7+16)),25,C.white,C.rule,3)+t(px+17,py+offset,nodeLabel(e.name,23),12,C.ink)});art+=t(635,190,'X-akse: Effekt',17,C.ink)+t(635,218,'Y-akse: Innsats',17,C.ink)+t(635,270,'Nedre høyre:',14,C.green,'start','font-weight="700"')+t(635,294,'Høy effekt / lav innsats',13,C.ink);return sheet(g.kind,w,h,art)}
function renderTree(g){const {nodes,edges}=g,ind=Object.fromEntries(nodes.map(n=>[n.id,0])),child=Object.fromEntries(nodes.map(n=>[n.id,[]]));edges.forEach(e=>{ind[e.to]++;child[e.from].push(e.to)});if(Object.values(ind).some(v=>v>1))throw Error('Hierarki krever at hvert barn har én forelder.');const roots=nodes.filter(n=>ind[n.id]===0);if(roots.length!==1)throw Error('Hierarkiet må ha én rot/ett hovedtema.');const levels=[],pos={},walk=(id,depth)=>{(levels[depth]??=[]).push(id);for(const c of child[id])walk(c,depth+1)};walk(roots[0].id,0);if(Object.keys(pos).length>20)throw Error('For stort hierarki.');const maxW=Math.max(...levels.map(l=>l.length)),w=Math.max(820,60+maxW*212),h=220+levels.length*120;levels.forEach((level,i)=>level.forEach((id,j)=>{pos[id]={x:(w-level.length*212)/2+j*212+20,y:116+i*120}}));let art='';edges.forEach(e=>{const a=pos[e.from],b=pos[e.to],sx=a.x+82,sy=a.y+60,ex=b.x+82,ey=b.y;art+=path(`M ${sx} ${sy} V ${(sy+ey)/2} H ${ex} V ${ey}`,C.line,false,1.6,false)});nodes.forEach(n=>{const p=pos[n.id],root=n.id===roots[0].id;art+=rect(p.x,p.y,164,60,root?C.accentLight:C.white,root?C.accent:C.ink,6)+t(p.x+82,p.y+37,nodeLabel(n.label,20),14,C.ink,'middle','font-weight="700"')});return sheet(g.kind,w,h,art)}
function renderSwimlane(g){const w=Math.max(910,175+g.items.length*188),h=200+g.lanes.length*96;let art='';g.lanes.forEach((lane,i)=>{const y=106+i*96;art+=`<rect x="18" y="${y}" width="${w-36}" height="88" fill="${i%2?C.white:'#eef1ef'}" stroke="${C.rule}"/>`+t(32,y+46,nodeLabel(lane,17),13,C.ink,'start','font-weight="700"')});g.items.forEach((item,i)=>{const x=192+i*186,y=116+g.lanes.indexOf(item.lane)*96;art+=rect(x,y,165,64,i===0?C.accentLight:C.white,i===0?C.accent:C.ink,6)+t(x+82,y+28,String(i+1).padStart(2,'0'),11,C.accent,'middle')+t(x+82,y+48,nodeLabel(item.task,20),12,C.ink,'middle','font-weight="650"');if(i<g.items.length-1){const next=g.items[i+1],ny=116+g.lanes.indexOf(next.lane)*96;art+=path(`M ${x+165} ${y+32} H ${x+176} V ${ny+32} H ${x+186}`,C.line)}});return sheet(g.kind,w,h,art)}
function renderCycle(g){const n=g.items.length,w=880,h=600,cx=440,cy=343,rx=260,ry=170;let lines='',boxes='';g.items.forEach((s,i)=>{const angle=-Math.PI/2+i*2*Math.PI/n,next=-Math.PI/2+(i+1)*2*Math.PI/n,x=cx+Math.cos(angle)*rx,y=cy+Math.sin(angle)*ry,x2=cx+Math.cos(next)*rx,y2=cy+Math.sin(next)*ry,xb=x-79,yb=y-36,dx=x2-x,dy=y2-y,len=Math.hypot(dx,dy),ux=dx/len,uy=dy/len;lines+=path(`M ${x+ux*100} ${y+uy*62} L ${x2-ux*100} ${y2-uy*62}`,C.line);boxes+=rect(xb,yb,158,72,i===0?C.accentLight:C.white,i===0?C.accent:C.ink,7)+t(x,y+6,nodeLabel(s,17),14,C.ink,'middle','font-weight="700"')});return sheet(g.kind,w,h,lines+boxes+t(cx,cy+9,ui('GJENTAS','REPEATS'),15,C.muted,'middle','font-family="ui-monospace,monospace" letter-spacing="1.8"'))}
function renderVenn(g){const w=890,h=460;let art=`<circle cx="340" cy="275" r="159" fill="#e3eefa" fill-opacity=".86" stroke="#5f83a8" stroke-width="2"/><circle cx="544" cy="275" r="159" fill="#f9d8c6" fill-opacity=".69" stroke="${C.accent}" stroke-width="2"/>`+t(262,260,nodeLabel(g.items[0],16),17,C.ink,'middle','font-weight="700"')+t(442,281,nodeLabel(g.items[1],21),15,C.ink,'middle','font-weight="750"')+t(625,260,nodeLabel(g.items[2],16),17,C.ink,'middle','font-weight="700"');return sheet(g.kind,w,h,art)}
function renderKanban(g){const n=g.columns.length,w=100+n*250,h=245+Math.max(...g.columns.map(c=>c.items.length))*62;let art='';g.columns.forEach((c,i)=>{const x=50+i*250;art+=rect(x,111,230,h-152,'#e8ebea',C.rule,8)+t(x+18,144,nodeLabel(c.title,24),16,C.ink,'start','font-weight="750"')+t(x+206,144,c.items.length,12,C.muted,'end');c.items.forEach((v,j)=>{const y=160+j*62;art+=rect(x+12,y,206,52,C.white,j===0&&i===1?C.accent:C.rule,5)+t(x+24,y+31,nodeLabel(v,26),13,C.ink,'start','font-weight="600"')})});return sheet(g.kind,w,h,art)}
function renderLayers(g){const w=850,h=168+g.items.length*89;let art='';g.items.forEach((v,i)=>{const x=148+i*14,y=117+i*89,width=590-i*28;art+=rect(x,y,width,68,i===0?C.accentLight:C.white,i===0?C.accent:C.rule,6)+t(w/2,y+39,nodeLabel(v,39),17,C.ink,'middle','font-weight="700"');if(i<g.items.length-1)art+=path(`M ${w/2} ${y+69} V ${y+86}`,C.line)});return sheet(g.kind,w,h,art)}
function renderComparison(g){const w=910,h=220+Math.max(...g.columns.map(c=>c.items.length))*65;let art='';g.columns.forEach((c,i)=>{const x=64+i*410;art+=rect(x,110,376,h-156,C.white,i===0?C.accent:C.rule,8)+rect(x,110,376,60,i===0?C.accentLight:'#e9edf0','none',8,0)+t(x+23,148,nodeLabel(c.title,28),18,C.ink,'start','font-weight="750"');c.items.forEach((v,j)=>{const y=211+j*65;art+=`<circle cx="${x+28}" cy="${y-5}" r="5" fill="${i===0?C.accent:C.line}"/>`+t(x+48,y,nodeLabel(v,35),16,C.ink)})});return sheet(g.kind,w,h,art)}
function renderState(g){const {nodes,edges}=g,n=nodes.length,w=870,h=600,cx=w/2,cy=344,rx=282,ry=184,pos={};nodes.forEach((node,i)=>{const a=-Math.PI/2+i*2*Math.PI/n;pos[node.id]={x:cx+Math.cos(a)*rx,y:cy+Math.sin(a)*ry}});let art='';edges.forEach(e=>{const a=pos[e.from],b=pos[e.to],dx=b.x-a.x,dy=b.y-a.y,dist=Math.hypot(dx,dy),ux=dx/dist,uy=dy/dist,offset=edges.some(r=>r.from===e.to&&r.to===e.from)?(e.from<e.to?22:-22):0;const ax=a.x+ux*90-uy*offset,ay=a.y+uy*35+ux*offset,bx=b.x-ux*90-uy*offset,by=b.y-uy*35+ux*offset;art+=path(`M ${ax} ${ay} Q ${(ax+bx)/2-uy*offset} ${(ay+by)/2+ux*offset} ${bx} ${by}`)});nodes.forEach((v,i)=>{const a=pos[v.id];art+=rect(a.x-92,a.y-35,184,70,i===0?C.accentLight:C.white,i===0?C.accent:C.ink,7)+t(a.x,a.y+6,nodeLabel(v.label,22),15,C.ink,'middle','font-weight="700"')});return sheet(g.kind,w,h,art)}

function renderActor(x,y,label){
 return `<circle cx="${x}" cy="${y}" r="18" fill="${C.paper}" stroke="${C.ink}" stroke-width="2"/>`
 +`<line x1="${x}" y1="${y+18}" x2="${x}" y2="${y+70}" stroke="${C.ink}" stroke-width="2" stroke-linecap="round"/>`
 +`<line x1="${x-28}" y1="${y+38}" x2="${x+28}" y2="${y+38}" stroke="${C.ink}" stroke-width="2" stroke-linecap="round"/>`
 +`<line x1="${x}" y1="${y+70}" x2="${x-22}" y2="${y+105}" stroke="${C.ink}" stroke-width="2" stroke-linecap="round"/>`
 +`<line x1="${x}" y1="${y+70}" x2="${x+22}" y2="${y+105}" stroke="${C.ink}" stroke-width="2" stroke-linecap="round"/>`
 +t(x,y+128,nodeLabel(label,18),16,C.ink,'middle','font-weight="700"');
}
function renderUseCase(cx,cy,label,accent=false){
 const rx=Math.max(90,Math.min(132,54+[...label].length*3.1)), ry=28;
 return `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${accent?C.accentLight:C.white}" stroke="${accent?C.accent:C.ink}" stroke-width="${accent?2:1.6}"/>`
 +t(cx,cy+5,nodeLabel(label,24),15,C.ink,'middle','font-weight="650"');
}
function renderUmlUsecase(g){
 const count=Math.max(g.leftCases.length+g.rightCases.length+g.sharedCases.length,3), w=1040, h=Math.max(520,208+count*70);
 const boundaryX=246,boundaryY=112,boundaryW=548,boundaryH=h-170, leftX=118, rightX=w-118;
 const leftStart=boundaryY+84, rightStart=boundaryY+84, sharedStart=boundaryY+boundaryH-58-g.sharedCases.length*72;
 let art='';
 art+=rect(boundaryX,boundaryY,boundaryW,boundaryH,'#fbfaf6',C.rule,8,1.5)+t(boundaryX+18,boundaryY+28,'SYSTEM',10,C.muted,'start','font-family="ui-monospace,monospace" letter-spacing="1.4"')+t(boundaryX+18,boundaryY+53,ui('Brukstilfeller og rettigheter','Use cases and permissions'),17,C.ink,'start','font-weight="700"');
 art+=renderActor(leftX,228,g.leftActor)+renderActor(rightX,228,g.rightActor);
 g.leftCases.forEach((label,i)=>{const cy=leftStart+i*72;art+=path(`M ${leftX+30} ${cy} H ${boundaryX+90}`,C.line,false,1.8,false)+renderUseCase(boundaryX+195,cy,label,i===0);});
 g.rightCases.forEach((label,i)=>{const cy=rightStart+i*72;art+=path(`M ${w- boundaryX - 90} ${cy} H ${rightX-30}`,C.line,false,1.8,false)+renderUseCase(boundaryX+boundaryW-195,cy,label,i===0&&g.leftCases.length===0);});
 g.sharedCases.forEach((label,i)=>{const cy=sharedStart+i*72;art+=path(`M ${leftX+16} ${cy} H ${boundaryX+180}`,C.line,true,1.6,false)+path(`M ${boundaryX+boundaryW-180} ${cy} H ${rightX-16}`,C.line,true,1.6,false)+renderUseCase(boundaryX+boundaryW/2,cy,label,true);});
 return sheet(g.kind,w,h,art,`${g.leftActor} og ${g.rightActor} med ${g.leftCases.length+g.rightCases.length+g.sharedCases.length} brukstilfeller`);
}


function renderActivity(g){
 const {nodes,edges}=g,indeg=Object.fromEntries(nodes.map(n=>[n.id,0])),out=Object.fromEntries(nodes.map(n=>[n.id,[]])),inc=Object.fromEntries(nodes.map(n=>[n.id,[]]));
 edges.forEach(e=>{indeg[e.to]++;out[e.from].push(e);inc[e.to].push(e)});
 const queue=nodes.filter(n=>!indeg[n.id]).map(n=>n.id),rank=Object.fromEntries(nodes.map(n=>[n.id,0]));
 for(let i=0;i<queue.length;i++)for(const e of out[queue[i]]){rank[e.to]=Math.max(rank[e.to],rank[e.from]+1);if(!--indeg[e.to])queue.push(e.to)}
 const cols=[]; nodes.forEach(n=>(cols[rank[n.id]]??=[]).push(n));
 const boxW=196,boxH=72,maxRow=Math.max(...cols.map(c=>c.length)),w=Math.max(860,120+(cols.length-1)*250+boxW+80),h=Math.max(410,190+maxRow*boxH+(maxRow-1)*72),pos={};
 cols.forEach((col,c)=>col.forEach((n,r)=>{const total=col.length*boxH+(col.length-1)*72,big=maxRow*boxH+(maxRow-1)*72;pos[n.id]={x:74+c*250,y:128+(big-total)/2+r*(boxH+72),w:boxW,h:boxH}}));
 const index={},idxIn={}; nodes.forEach(n=>{out[n.id].sort((a,b)=>pos[a.to].y-pos[b.to].y).forEach((e,i)=>index[`${e.from}|${e.to}`]=[i,out[n.id].length]);inc[n.id].sort((a,b)=>pos[a.from].y-pos[b.from].y).forEach((e,i)=>idxIn[`${e.from}|${e.to}`]=[i,inc[n.id].length])});
 let lines='';
 for(const e of edges){const a=pos[e.from],b=pos[e.to],key=`${e.from}|${e.to}`,o=index[key],ii=idxIn[key],sx=a.x+a.w,ex=b.x,sy=a.y+a.h*(o[0]+1)/(o[1]+1),ey=b.y+b.h*(ii[0]+1)/(ii[1]+1),mid=(sx+ex)/2,sign=ey>sy?1:-1; const d=Math.abs(sy-ey)<1?`M ${sx} ${sy} H ${ex}`:`M ${sx} ${sy} H ${mid-9} Q ${mid} ${sy} ${mid} ${sy+sign*9} V ${ey-sign*9} Q ${mid} ${ey} ${mid+9} ${ey} H ${ex}`; lines+=path(d); if(e.label){const lx=mid,ly=Math.min(sy,ey)-10; lines+=rect(lx-21,ly-15,42,20,C.paper,'none',2,0)+t(lx,ly,e.label,11,C.accent,'middle');}}
 let boxes='';
 for(const n of nodes){const q=pos[n.id],label=normal(n.label),decision=n.label.endsWith('?'),isStart=['start','startpunkt'].includes(label),isEnd=['slutt','end'].includes(label); if(isStart){const cx=q.x+q.w/2,cy=q.y+q.h/2; boxes+=`<circle cx="${cx}" cy="${cy}" r="18" fill="${C.ink}"/>`+t(cx,cy+42,'Start',12,C.ink,'middle','font-weight="650"');} else if(isEnd){const cx=q.x+q.w/2,cy=q.y+q.h/2; boxes+=`<circle cx="${cx}" cy="${cy}" r="20" fill="${C.paper}" stroke="${C.ink}" stroke-width="2"/><circle cx="${cx}" cy="${cy}" r="11" fill="${C.ink}"/>`+t(cx,cy+44,'Slutt',12,C.ink,'middle','font-weight="650"');} else if(decision){const cx=q.x+q.w/2,cy=q.y+q.h/2; boxes+=`<polygon points="${cx},${q.y-10} ${q.x+q.w+14},${cy} ${cx},${q.y+q.h+10} ${q.x-14},${cy}" fill="${C.accentLight}" stroke="${C.accent}" stroke-width="2"/>`+t(cx,cy+4,nodeLabel(n.label,22),12,C.ink,'middle','font-weight="700"');} else {boxes+=rect(q.x,q.y,q.w,q.h,C.white,C.ink,16,1.6)+t(q.x+q.w/2,q.y+42,nodeLabel(n.label,24),15,C.ink,'middle','font-weight="700"');}}
 return sheet(g.kind,w,h,lines+boxes,`${nodes.length} aktivitetspunkter og ${edges.length} overganger`);
}
function renderClassDiagram(g){
 const cols=Math.min(g.classes.length<=2?2:3,g.classes.length),rows=Math.ceil(g.classes.length/cols),boxW=238,gapX=46,gapY=50;
 const rowHeights=[];for(let r=0;r<rows;r++)rowHeights[r]=Math.max(...g.classes.slice(r*cols,(r+1)*cols).map(c=>Math.max(96,58+c.members.length*24)));
 const w=Math.max(900,84+cols*(boxW+gapX)),h=170+rowHeights.reduce((a,b)=>a+b,0)+(rows-1)*gapY;
 const pos={};let y=118;
 for(let r=0;r<rows;r++){const row=g.classes.slice(r*cols,(r+1)*cols),rowW=row.length*boxW+(row.length-1)*gapX;let x=(w-rowW)/2;
  for(const c of row){pos[normal(c.name)]={x,y,w:boxW,h:Math.max(96,58+c.members.length*24),row:r,col:x};x+=boxW+gapX;}
  y+=rowHeights[r]+gapY;
 }
 const marker=(x,y,ux,uy,kind)=>{
  const sideX=-uy,sideY=ux,point=(along,side=0)=>[x-ux*along+sideX*side,y-uy*along+sideY*side].map(n=>n.toFixed(1)).join(',');
  if(kind==='--|>')return `<polygon data-uml-marker="inheritance" points="${point(0)} ${point(16,8)} ${point(16,-8)}" fill="${C.paper}" stroke="${C.ink}" stroke-width="1.6"/>`;
  if(kind==='--*'||kind==='--o')return `<polygon data-uml-marker="${kind==='--*'?'composition':'aggregation'}" points="${point(0)} ${point(12,6)} ${point(24)} ${point(12,-6)}" fill="${kind==='--*'?C.ink:C.paper}" stroke="${C.ink}" stroke-width="1.6"/>`;
  if(kind==='-->')return `<path data-uml-marker="navigability" d="M ${point(11,6)} L ${point(0)} L ${point(11,-6)}" fill="none" stroke="${C.ink}" stroke-width="1.6"/>`;
  return '';
 };
 let lines='';
 for(const rel of g.relations){const a=pos[normal(rel.from)],b=pos[normal(rel.to)],ax=a.x+a.w/2,ay=a.y+a.h/2,bx=b.x+b.w/2,by=b.y+b.h/2;
  let pts=[];
  if(a.row===b.row && Math.abs(ax-bx)>boxW+gapX+5){const trackY=Math.max(a.y+a.h,b.y+b.h)+22;pts=[[ax,a.y+a.h],[ax,trackY],[bx,trackY],[bx,b.y+b.h]];}
  else if(a.row===b.row){const right=ax<bx;pts=[[right?a.x+a.w:a.x,ay],[right?b.x:b.x+b.w,by]];}
  else {const downward=ay<by;pts=[[ax,downward?a.y+a.h:a.y],[bx,downward?b.y:b.y+b.h]];}
  let d=`M ${pts[0][0]} ${pts[0][1]}`;for(const [x,y] of pts.slice(1))d+=` L ${x} ${y}`;
  const dest=pts.at(-1),before=pts.at(-2),len=Math.hypot(dest[0]-before[0],dest[1]-before[1]),ux=(dest[0]-before[0])/len,uy=(dest[1]-before[1])/len;
  const trim=rel.type==='--*'||rel.type==='--o'?24:rel.type==='--|>'?16:rel.type==='-->'?9:0;
  const lineEnd=[dest[0]-ux*trim,dest[1]-uy*trim];d=d.replace(/ L [\d.]+ [\d.]+$/,` L ${lineEnd[0].toFixed(1)} ${lineEnd[1].toFixed(1)}`);
  lines+=`<path data-uml-relation="${E(rel.type)}" d="${d}" stroke="${C.line}" stroke-width="1.6" fill="none" stroke-linejoin="round"/>`+marker(dest[0],dest[1],ux,uy,rel.type);
  if(rel.label){const mid=pts.length>2?[(pts[1][0]+pts[2][0])/2,pts[1][1]]:[(pts[0][0]+dest[0])/2,(pts[0][1]+dest[1])/2];const width=Math.max(52,rel.label.length*7+12);lines+=rect(mid[0]-width/2,mid[1]-26,width,19,C.paper,'none',2,0)+t(mid[0],mid[1]-12,rel.label,11,C.muted,'middle');}
 }
 let boxes='';for(const cls of g.classes){const p=pos[normal(cls.name)];boxes+=rect(p.x,p.y,p.w,p.h,C.white,C.ink,4,1.5)+`<line x1="${p.x}" y1="${p.y+42}" x2="${p.x+p.w}" y2="${p.y+42}" stroke="${C.rule}" stroke-width="1.2"/>`+t(p.x+p.w/2,p.y+27,nodeLabel(cls.name,20),17,C.ink,'middle','font-weight="750"');cls.members.forEach((m,i)=>boxes+=t(p.x+14,p.y+67+i*24,nodeLabel(m,28),13,C.ink,'start','font-family="ui-monospace,monospace"'));}
 return sheet(g.kind,w,h,lines+boxes,`${g.classes.length} klasser og ${g.relations.length} relasjoner`);
}
function renderUmlUsecaseAdvanced(g){
 const leftActors=g.actors.slice(0,Math.ceil(g.actors.length/2)),rightActors=g.actors.slice(Math.ceil(g.actors.length/2));
 const oneColumn=g.useCases.length<=4,rows=Math.ceil(g.useCases.length/(oneColumn?1:2)),w=1180,h=Math.max(620,240+rows*104,290+(Math.ceil(g.actors.length/2)+1)*160);
 const boundaryX=260,boundaryY=110,boundaryW=660,boundaryH=h-170;
 let art=rect(boundaryX,boundaryY,boundaryW,boundaryH,'#fbfaf6',C.rule,8,1.5)+t(boundaryX+18,boundaryY+28,'SYSTEM',10,C.muted,'start','font-family="ui-monospace,monospace" letter-spacing="1.4"')+t(boundaryX+18,boundaryY+52,nodeLabel(g.system,24),18,C.ink,'start','font-weight="700"');
 const actorPos={},gap=(boundaryH-120)/(Math.max(leftActors.length,rightActors.length)+1);
 leftActors.forEach((name,i)=>{const y=boundaryY+90+(i+1)*gap;actorPos[normal(name)]={x:132,y,left:true};art+=renderActor(132,y,name);});
 rightActors.forEach((name,i)=>{const y=boundaryY+90+(i+1)*gap;actorPos[normal(name)]={x:w-132,y,left:false};art+=renderActor(w-132,y,name);});
 const casePos={};g.useCases.forEach((name,i)=>{const col=oneColumn?0:i%2,row=oneColumn?i:Math.floor(i/2),x=oneColumn?boundaryX+boundaryW/2:(col===0?boundaryX+190:boundaryX+boundaryW-190),y=boundaryY+112+row*((boundaryH-170)/Math.max(rows-1,1));casePos[normal(name)]={x,y,rx:Math.max(90,Math.min(132,54+[...name].length*3.1)),ry:28};});
 const ellipseEdge=(from,to)=>{const dx=to.x-from.x,dy=to.y-from.y,scale=1/Math.sqrt((dx*dx)/(from.rx*from.rx)+(dy*dy)/(from.ry*from.ry));return {x:from.x+dx*scale,y:from.y+dy*scale};};
 // Association: real actor contact point, terminating on ellipse perimeter (no floating horizontal line).
 const usedPerActor={};for(const rel of g.actorLinks){const a=actorPos[normal(rel.from)],u=casePos[normal(rel.to)],key=normal(rel.from),index=usedPerActor[key]||0;usedPerActor[key]=index+1;
  const sx=a.x+(a.left?24:-24),sy=a.y+38+Math.min(16,index*4),edge=ellipseEdge(u,{x:sx,y:sy});
  art+=`<path data-uml-actor="${E(rel.from)}" data-uml-usecase="${E(rel.to)}" d="M ${sx.toFixed(1)} ${sy.toFixed(1)} L ${edge.x.toFixed(1)} ${edge.y.toFixed(1)}" fill="none" stroke="${C.line}" stroke-width="1.6"/>`;
 }
 const relations=[...g.includeLinks.map(r=>({...r,kind:'include'})),...g.extendLinks.map(r=>({...r,kind:'extend'}))];
 relations.forEach((rel,i)=>{const a=casePos[normal(rel.from)],b=casePos[normal(rel.to)],start=ellipseEdge(a,b),end=ellipseEdge(b,a),dx=b.x-a.x,dy=b.y-a.y,dist=Math.hypot(dx,dy),offset=23+(i%3)*13,sign=i%2?-1:1,nx=-dy/dist,ny=dx/dist;
  const cx=(start.x+end.x)/2+nx*offset*sign,cy=(start.y+end.y)/2+ny*offset*sign;
  const tPos=0.28,labelX=(1-tPos)**2*start.x+2*(1-tPos)*tPos*cx+tPos*tPos*end.x,labelY=(1-tPos)**2*start.y+2*(1-tPos)*tPos*cy+tPos*tPos*end.y,label=`«${rel.kind}»`,labelW=82;
  art+=`<path data-uml-dependency="${rel.kind}" data-from="${E(rel.from)}" data-to="${E(rel.to)}" d="M ${start.x.toFixed(1)} ${start.y.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${end.x.toFixed(1)} ${end.y.toFixed(1)}" fill="none" stroke="${C.line}" stroke-dasharray="5 4" stroke-width="1.6" marker-end="url(#uml-dependency)"/>`;
  art+=rect(labelX-labelW/2,labelY-29,labelW,17,C.paper,'none',2,0)+t(labelX,labelY-16,label,11,C.muted,'middle');
 });
 for(const name of g.useCases){const p=casePos[normal(name)];art+=renderUseCase(p.x,p.y,name,false);}
 return sheet(g.kind,w,h,art,`${g.actors.length} aktører, ${g.useCases.length} brukstilfeller`);
}
function svgFor(g,interactive=false){switch(g.kind){case 'architecture':return renderGraph(g,interactive);case 'flowchart':return renderFlowchartLegacy(g);case 'process':return renderProcess(g);case 'timeline':return renderTimeline(g);case 'mindmap':return renderMindmap(g);case 'sequence':return renderSequence(g);case 'uml-usecase':return renderUmlUsecase(g);case 'uml-usecase-advanced':return renderUmlUsecaseAdvanced(g);case 'uml-class':return renderClassDiagram(g);case 'uml-activity':return renderActivity(g);case 'quadrant':return renderQuadrant(g);case 'tree':return renderTree(g);case 'swimlane':return renderSwimlane(g);case 'cycle':return renderCycle(g);case 'venn':return renderVenn(g);case 'kanban':return renderKanban(g);case 'layers':return renderLayers(g);case 'comparison':return renderComparison(g);case 'state':return renderState(g);default:throw Error('Ukjent diagramtype.') }}
// Miniatures: deliberately simple, schematic examples sized for the selection cards.
function thumbnail(kind){const r=(x,y,w,h,accent=false)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="5" fill="${accent?'#f6e4e4':'#fff'}" stroke="${accent?'#8b1c1c':'#566474'}" stroke-width="1.7"/>`,l=(d)=>`<path d="${d}" stroke="#788b99" stroke-width="2" fill="none" stroke-linejoin="round"/>`,circle=(x,y,rad=7)=>`<circle cx="${x}" cy="${y}" r="${rad}" fill="#8b1c1c"/>`,tx=(x,y,v)=>t(x,y,v,12,C.ink,'middle','font-weight="650"');let a='';
 switch(kind){case 'architecture':a=r(20,64,83,46)+r(143,64,83,46,true)+r(267,22,73,40)+r(267,103,73,40)+l('M 103 87 H 143 M 226 87 H 245 V 42 H 267 M 245 87 V 123 H 267')+tx(61,92,'Frontend')+tx(184,92,'Backend')+tx(304,47,'Database')+tx(304,127,'Cache');break;
 case 'flowchart':a=r(12,66,59,42)+l('M 71 87 H 111 M 190 87 H 223 V 40 H 263 M 223 87 V 133 H 263')+`<polygon points="150,48 190,87 150,126 110,87" fill="#f6e4e4" stroke="#8b1c1c" stroke-width="2"/>`+r(263,20,80,40)+r(263,113,80,40)+tx(41,91,'Start')+tx(150,91,'Ja?')+tx(303,45,'Valg A')+tx(303,137,'Valg B');break;
 case 'process':a=[0,1,2,3].map((i)=>r(10+i*88,55,72,60,i===1)+tx(46+i*88,88,'Steg '+(i+1))).join('')+l('M 82 85 H 98 M 170 85 H 186 M 258 85 H 274');break;
 case 'timeline':a=l('M 20 92 H 339')+[50,130,210,290].map((x,i)=>circle(x,92)+tx(x,60,''+(2024+i))+tx(x,125,['Idé','Pilot','Test',ui('Klar','Ready')][i])).join('');break;
 case 'mindmap':a=r(126,60,106,54,true)+tx(179,91,'Tema')+[['M 126 78 H 93 V 34 H 74',r(4,18,70,34),tx(39,39,'Idé 1')],['M 126 98 H 90 V 137 H 74',r(4,120,70,34),tx(39,141,'Idé 2')],['M 232 78 H 270 V 34 H 287',r(287,18,70,34),tx(322,39,'Idé 3')],['M 232 98 H 270 V 137 H 287',r(287,120,70,34),tx(322,141,'Idé 4')]].map(x=>l(x[0])+x[1]+x[2]).join('');break;
 case 'sequence':a=['Bruker','API','DB'].map((x,i)=>r(15+i*122,12,85,36,i===1)+tx(57+i*122,35,x)+l(`M ${57+i*122} 48 V 152`)).join('')+l('M 58 75 H 179 M 179 102 H 301 M 301 129 H 179')+tx(119,69,'Kall')+tx(240,97,'Les');break;
 case 'uml-usecase':a=`<circle cx="44" cy="47" r="10" fill="#fff" stroke="#27323d" stroke-width="1.8"/><line x1="44" y1="57" x2="44" y2="88" stroke="#27323d" stroke-width="1.8"/><line x1="28" y1="69" x2="60" y2="69" stroke="#27323d" stroke-width="1.8"/><line x1="44" y1="88" x2="31" y2="108" stroke="#27323d" stroke-width="1.8"/><line x1="44" y1="88" x2="57" y2="108" stroke="#27323d" stroke-width="1.8"/>`+`<circle cx="318" cy="47" r="10" fill="#fff" stroke="#27323d" stroke-width="1.8"/><line x1="318" y1="57" x2="318" y2="88" stroke="#27323d" stroke-width="1.8"/><line x1="302" y1="69" x2="334" y2="69" stroke="#27323d" stroke-width="1.8"/><line x1="318" y1="88" x2="305" y2="108" stroke="#27323d" stroke-width="1.8"/><line x1="318" y1="88" x2="331" y2="108" stroke="#27323d" stroke-width="1.8"/>`+`<rect x="88" y="19" width="186" height="118" rx="8" fill="#fbfaf6" stroke="#d1d6d4" stroke-width="1.4"/>`+`<ellipse cx="180" cy="51" rx="62" ry="19" fill="#f6e4e4" stroke="#8b1c1c" stroke-width="1.8"/>`+`<ellipse cx="180" cy="101" rx="70" ry="19" fill="#fff" stroke="#27323d" stroke-width="1.5"/>`+l('M 60 51 H 118 M 242 101 H 301')+tx(180,55,'Logg inn')+tx(180,105,'Rettigheter');break;
 case 'uml-usecase-advanced':a=`<circle cx="34" cy="42" r="9" fill="#fff" stroke="#27323d" stroke-width="1.6"/><line x1="34" y1="51" x2="34" y2="77" stroke="#27323d" stroke-width="1.6"/><line x1="22" y1="61" x2="46" y2="61" stroke="#27323d" stroke-width="1.6"/><line x1="34" y1="77" x2="24" y2="94" stroke="#27323d" stroke-width="1.6"/><line x1="34" y1="77" x2="44" y2="94" stroke="#27323d" stroke-width="1.6"/>`+`<circle cx="34" cy="118" r="9" fill="#fff" stroke="#27323d" stroke-width="1.6"/><line x1="34" y1="127" x2="34" y2="152" stroke="#27323d" stroke-width="1.6"/><line x1="22" y1="137" x2="46" y2="137" stroke="#27323d" stroke-width="1.6"/>`+`<rect x="88" y="15" width="188" height="136" rx="8" fill="#fbfaf6" stroke="#d1d6d4" stroke-width="1.4"/>`+`<ellipse cx="180" cy="48" rx="55" ry="18" fill="#fff" stroke="#27323d" stroke-width="1.5"/>`+`<ellipse cx="180" cy="95" rx="63" ry="18" fill="#f6e4e4" stroke="#8b1c1c" stroke-width="1.8"/>`+`<ellipse cx="180" cy="129" rx="55" ry="18" fill="#fff" stroke="#27323d" stroke-width="1.5"/>`+l('M 45 42 H 124 M 45 118 H 124 M 235 48 Q 262 64 235 95')+tx(180,52,'Logg inn')+tx(180,99,'Admin')+tx(180,133,'Se innhold');break;
 case 'uml-class':a=r(18,20,118,120,true)+r(208,30,118,102)+l('M 18 56 H 136 M 208 66 H 326 M 136 74 H 208')+tx(77,42,'Bruker')+tx(267,52,'Rolle')+tx(77,82,'+id:int')+tx(267,87,'+navn');break;
 case 'uml-activity':a=`<circle cx="30" cy="86" r="12" fill="#27323d"/>`+r(70,58,82,56)+`<polygon points="205,47 246,86 205,125 164,86" fill="#f6e4e4" stroke="#8b1c1c" stroke-width="2"/>`+`<circle cx="330" cy="86" r="12" fill="#fff" stroke="#27323d" stroke-width="2"/><circle cx="330" cy="86" r="6" fill="#27323d"/>`+l('M 42 86 H 70 M 152 86 H 164 M 246 86 H 318')+tx(111,90,'Registrer')+tx(205,91,'OK?');break;
 case 'quadrant':a=r(71,17,218,134)+l('M 180 17 V 151 M 71 84 H 289')+circle(234,56,9)+circle(112,121,9)+circle(258,121,9)+tx(180,166,'Effekt →');break;
 case 'tree':a=r(132,7,95,36,true)+tx(179,31,'Prosjekt')+l('M 179 43 V 63 H 70 V 82 M 179 63 V 82 M 179 63 H 291 V 82')+[18,132,246].map((x,i)=>r(x,82,95,40)+tx(x+47,106,['Design','Kode','Test'][i])).join('');break;
 case 'swimlane':a=[0,1,2].map((i)=>r(12,15+i*51,336,47,i===0)).join('')+[0,1,2].map((i)=>r(117+i*66,23+i*51,81,33)+tx(157+i*66,44+i*51,'Steg')).join('');break;
 case 'cycle':a=l('M 126 45 Q 180 12 235 45 M 292 88 Q 310 122 235 142 M 125 142 Q 51 122 68 87')+r(121,15,114,43,true)+r(244,74,109,43)+r(121,118,114,43)+r(8,74,109,43)+tx(178,42,'Planlegg')+tx(298,100,'Utfør')+tx(178,145,'Mål')+tx(63,100,'Lær');break;
 case 'venn':a=`<circle cx="132" cy="83" r="67" stroke="#557fa4" stroke-width="2" fill="#c4ddec" fill-opacity=".8"/><circle cx="224" cy="83" r="67" stroke="#8b1c1c" stroke-width="2" fill="#f1c9b7" fill-opacity=".7"/>`+tx(102,86,'A')+tx(180,86,'Felles')+tx(255,86,'B');break;
 case 'kanban':a=[0,1,2].map((i)=>r(10+i*118,13,105,144)+tx(62+i*118,37,['Å gjøre','Pågår','Ferdig'][i])+r(20+i*118,51,85,38,i===1)+r(20+i*118,101,85,38)).join('');break;
 case 'layers':a=[0,1,2,3].map((i)=>r(50+i*14,12+i*39,260-i*28,33,i===0)+tx(179,33+i*39,['UI','Tjenester','Domene','Data'][i])).join('');break;
 case 'comparison':a=r(18,20,155,135,true)+r(188,20,155,135)+tx(95,49,'Alternativ A')+tx(267,49,'Alternativ B')+tx(95,91,'• Styrke')+tx(267,91,'• Styrke')+tx(95,123,'• Ulempe')+tx(267,123,'• Ulempe');break;
 case 'state':a=r(8,52,92,49)+r(135,16,91,49,true)+r(263,94,91,49)+tx(54,83,'Utkast')+tx(180,46,'Vurderes')+tx(308,123,'Godkjent')+l('M 100 70 L 135 50 M 226 65 L 263 100 M 263 121 Q 169 170 77 102');break;
 }return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 361 172" aria-hidden="true" focusable="false">${a}</svg>`}
function addCards(){for(const d of DESIGNS){const el=document.createElement('button');el.type='button';el.className='design-card';el.dataset.kind=d.id;el.setAttribute('aria-pressed',d.id==='architecture'?'true':'false');el.setAttribute('aria-label',`${ui('Velg','Choose')} ${d.name}. ${d.why}`);el.innerHTML=`<div class="mini">${thumbnail(d.id)}</div><div class="card-body"><span class="card-index">${d.group==='featured'?ui('ANBEFALT','POPULAR'):ui('DIAGRAMTYPE','TYPE')}</span><span class="card-title">${E(d.name)}</span><span class="card-description">${E(d.why)}</span><span class="card-action">${ui('Velg og prøv','Choose and try')} →</span></div>`;el.addEventListener('click',()=>choose(d.id,true,true));$(d.group==='featured'?'featured-grid':'other-grid').appendChild(el);const opt=document.createElement('option');opt.value=d.id;opt.textContent=d.name;$('kind').appendChild(opt)}}
let activeKind='architecture';
let current=null;
let currentSource='';
let activeGraphNode='';
let connectSource='';
let pointerDrag=null;
const graphUndoStack=[],graphRedoStack=[];
const designDrafts=new Map();
function saveGraphHistory(snapshot){if(!snapshot||snapshot.kind!=='architecture')return;graphUndoStack.push(structuredClone(snapshot));if(graphUndoStack.length>40)graphUndoStack.shift();graphRedoStack.length=0;}
function restoreGraphHistory(from,to){if(!from.length||current?.kind!=='architecture')return;to.push(structuredClone(current));current=from.pop();syncGraphInput();refreshGraphEditor();graphMessage(ui('Forrige endring er gjenopprettet.','Graph edit restored.'));}
function choose(kind,example,scroll=false){
 const d=getDesign(kind),previous=activeKind;
  if(previous!==d.id)closeCanvasEditor();
 if(previous!==d.id){
  designDrafts.set(previous,{text:$('prompt').value,graph:current?.kind===previous?structuredClone(current):null});
 }
 activeKind=d.id;$('kind').value=d.id;
 $('selected-label').textContent=d.name;$('syntax').textContent=d.syntax;
 document.querySelectorAll('.design-card').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.kind===kind)));
 if(previous!==d.id || example){
  const draft=example?null:designDrafts.get(d.id);
  $('prompt').value=draft?.text??d.example;
  if(draft?.graph && draft.text===$('prompt').value){current=structuredClone(draft.graph);currentSource=draft.text;}
 }
 generate();
 if(scroll)document.querySelector('.ds-page .preview').scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});
}
function standaloneHtml(g){const svg=svgFor(g),name=getDesign(g.kind).name;return `<!doctype html>\n<html lang="${LANGUAGE==='en'?'en':'nb'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'"><title>${E(name)}</title><style>body{margin:0;padding:24px;background:${C.paper};color:${C.ink};font-family:system-ui,sans-serif}.diagram{width:100%;max-width:1250px;margin:auto;overflow-x:auto}svg{max-width:none}@media print{body{padding:0}.diagram{overflow:visible}svg{min-width:0!important}}</style></head><body><main class="diagram">${svg}</main></body></html>`}
function redrawGraph(){if(current&&current.kind==='architecture'){$('rendered').innerHTML=svgFor(current,true);decorateCanvas();}}
function materializePositions(){if(current?.kind!=='architecture')return;
 const {pos}=graphLayout(current);
 current.positions=Object.fromEntries(Object.entries(pos).map(([id,{x,y}])=>[id,{x,y}]));
}
function graphMessage(text,error=false){
 $('graph-status').textContent=text;$('graph-status').classList.toggle('error',error);
 const inline=$('canvas-graph-status');if(inline){inline.textContent=text;inline.classList.toggle('error',error);}
}
function syncGraphInput(){
 if(!current||current.kind!=='architecture')return;
 $('prompt').value=serializeArchitecture(current);currentSource=$('prompt').value;
 $('status').textContent=getDesign(current.kind).name+': '+current.nodes.length+' '+ui('noder','nodes')+' · '+current.edges.length+' '+ui('koblinger','links')+'.';
}
function refillOptions(select,items,getLabel){const old=select.value;select.replaceChildren();for(const item of items){const opt=document.createElement('option');opt.value=item.id;opt.textContent=getLabel(item);select.appendChild(opt);}if(items.some(i=>i.id===old))select.value=old;}
function refreshGraphEditor(){
 const enabled=current?.kind==='architecture';$('graph-editor').hidden=!enabled;$('graph-editor-link').hidden=false;
 if(!enabled)return;
 const nodes=current.nodes,edges=current.edges;
 if(!nodes.some(n=>n.id===activeGraphNode))activeGraphNode=nodes[0].id;
 for(const id of ['graph-node','graph-from','graph-to'])refillOptions($(id),nodes,n=>n.label);
 $('graph-node').value=activeGraphNode;
 if($('graph-from').value===$('graph-to').value&&nodes.length>1)$('graph-to').value=nodes[1].id;
 $('graph-name').value=nodes.find(n=>n.id===activeGraphNode).label;
 $('graph-type').value=nodes.find(n=>n.id===activeGraphNode).type||'';
 const options=edges.map((e,i)=>({id:String(i),label:nodes.find(n=>n.id===e.from).label+' → '+nodes.find(n=>n.id===e.to).label+(e.label?' ('+e.label+')':'')}));
 refillOptions($('graph-edge'),options,e=>e.label);
 $('graph-delete').disabled=!edges.length;$('graph-reverse').disabled=!edges.length;$('graph-update').disabled=!edges.length;
 $('graph-undo').disabled=!graphUndoStack.length;$('graph-redo').disabled=!graphRedoStack.length;
 syncCanvasGraphTools();
 redrawGraph();
}
function applyGraphEdit(fn){
 if(!current||current.kind!=='architecture')return;
 const before=structuredClone(current);
 try{fn();if(JSON.stringify(before)!==JSON.stringify(current))saveGraphHistory(before);syncGraphInput();refreshGraphEditor();graphMessage(ui('Diagrammet er oppdatert. Lagre en prosjektfil for å beholde plasseringene.','Diagram updated. Save a project file to retain positions.'));}
 catch(err){current=before;refreshGraphEditor();graphMessage(err.message||String(err),true);}
}
function createGraphConnection(from,to,label=''){
 if(from===to)throw Error(ui('Velg to forskjellige noder.','Choose two different nodes.'));
 const g=current;
 if(!g.nodes.some(n=>n.id===from)||!g.nodes.some(n=>n.id===to))throw Error('Invalid node.');
 if(/[;\n\[\]]/.test(label))throw Error('Invalid connection label.');
 if(g.edges.some(e=>e.from===from&&e.to===to))throw Error(ui('Forbindelsen finnes allerede.','Connection already exists.'));
 if(g.edges.length>=12)throw Error(ui('Maks 12 forbindelser.','Maximum 12 connections.'));
 const updated=[...g.edges,{from,to,label}];
 if(!graphIsAcyclic(g.nodes,updated))throw Error(ui('Forbindelsen skaper en syklus.','Connection would create a cycle.'));
 materializePositions();g.edges=updated;
}


// Direct-on-canvas editing is model-backed, never a raw SVG text replacement.
// The editor form is a sibling of #rendered, so a redraw cannot destroy or hide it.
let canvasSlots = new Map(), canvasActiveSlot = null, canvasAdding = false, canvasWasDragged = false;
function canvasSlotsFor(g){
  const slots=[];
  const add=(id,value,change,max=38)=>slots.push({id,value:String(value),change,max});
  const renameReferences=(pairs,oldValue,newValue)=>{for(const item of pairs)for(const key of ['from','to'])if(item[key]===oldValue)item[key]=newValue;};
  if(['architecture','flowchart','tree','state','uml-activity'].includes(g.kind)){
    g.nodes.forEach((node,i)=>{
      add('nodes:'+i,node.label,(d,value)=>{d.nodes[i].label=value;},38);
      if(g.kind==='architecture'&&node.type)add('types:'+i,node.type,(d,value)=>{d.nodes[i].type=value;},24);
    });
    g.edges.forEach((edge,i)=>{if(edge.label)add('edges:'+i,edge.label,(d,value)=>{d.edges[i].label=value;},14);});
  } else if(['process','cycle','layers','venn'].includes(g.kind)){
    g.items.forEach((item,i)=>add('items:'+i,item,(d,value)=>{d.items[i]=value;},g.kind==='venn'?28:46));
  } else if(g.kind==='mindmap'){
    add('center',g.center,(d,value)=>{d.center=value;},28);
    g.items.forEach((item,i)=>add('items:'+i,item,(d,value)=>{d.items[i]=value;},28));
  } else if(g.kind==='timeline'){
    g.items.forEach((e,i)=>{add('time:'+i,e.when,(d,v)=>{d.items[i].when=v;},24);add('event:'+i,e.what,(d,v)=>{d.items[i].what=v;},38);});
  } else if(g.kind==='sequence'){
    g.actors.forEach((a,i)=>add('actor:'+i,a,(d,v)=>{for(const e of d.events)for(const key of ['from','to'])if(e[key]===a)e[key]=v;},19));
    g.events.forEach((e,i)=>add('message:'+i,e.message,(d,v)=>{d.events[i].message=v;},34));
  } else if(g.kind==='uml-usecase'){
    add('leftActor',g.leftActor,(d,v)=>{d.leftActor=v;},18);
    add('rightActor',g.rightActor,(d,v)=>{d.rightActor=v;},18);
    for(const key of ['leftCases','rightCases','sharedCases'])g[key].forEach((v,i)=>add(key+':'+i,v,(d,value)=>{d[key][i]=value;},28));
  } else if(g.kind==='uml-usecase-advanced'){
    add('system',g.system,(d,v)=>{d.system=v;},24);
    g.actors.forEach((a,i)=>add('actor:'+i,a,(d,v)=>{d.actors[i]=v;for(const link of d.actorLinks)if(link.from===a)link.from=v;},18));
    g.useCases.forEach((a,i)=>add('case:'+i,a,(d,v)=>{d.useCases[i]=v;renameReferences([...d.actorLinks,...d.includeLinks,...d.extendLinks],a,v);},28));
  } else if(g.kind==='uml-class'){
    g.classes.forEach((c,i)=>{
      add('class:'+i,c.name,(d,v)=>{d.classes[i].name=v;renameReferences(d.relations,c.name,v);},18);
      c.members.forEach((m,j)=>add('member:'+i+':'+j,m,(d,v)=>{d.classes[i].members[j]=v;},28));
    });
    g.relations.forEach((r,i)=>{if(r.label)add('relation:'+i,r.label,(d,v)=>{d.relations[i].label=v;},24);});
  } else if(g.kind==='quadrant'){
    g.items.forEach((e,i)=>add('item:'+i,e.name,(d,v)=>{d.items[i].name=v;},28));
  } else if(g.kind==='swimlane'){
    g.lanes.forEach((lane,i)=>add('lane:'+i,lane,(d,v)=>{for(const item of d.items)if(item.lane===lane)item.lane=v;d.lanes[i]=v;},20));
    g.items.forEach((e,i)=>add('task:'+i,e.task,(d,v)=>{d.items[i].task=v;},28));
  } else if(['kanban','comparison'].includes(g.kind)){
    g.columns.forEach((c,i)=>{add('column:'+i,c.title,(d,v)=>{d.columns[i].title=v;},25);c.items.forEach((v,j)=>add('item:'+i+':'+j,v,(d,value)=>{d.columns[i].items[j]=value;},32));});
  }
  return slots;
}
function serializeCanvasGraph(g){
  const k=g.kind;
  const graphLine=()=>{
    const names=Object.fromEntries(g.nodes.map(n=>[n.id,n.label]));
    return g.edges.map(e=>names[e.from]+' -> '+names[e.to]+(e.label?' ['+e.label+']':'')).join('; ');
  };
  if(k==='architecture')return serializeArchitecture(g);
  if(['flowchart','tree','state','uml-activity'].includes(k))return graphLine();
  if(['process','cycle','layers'].includes(k))return g.items.join(', ');
  if(k==='mindmap')return g.center+': '+g.items.join(', ');
  if(k==='timeline')return g.items.map(e=>e.when+' | '+e.what).join('; ');
  if(k==='sequence')return g.events.map(e=>e.from+' -> '+e.to+': '+e.message).join('; ');
  if(k==='uml-usecase')return [g.leftActor,g.rightActor,g.leftCases.join(', '),g.rightCases.join(', '),g.sharedCases.join(', ')].join(' | ');
  if(k==='uml-usecase-advanced')return [
    'System: '+g.system,'Actors: '+g.actors.join(', '),'Use cases: '+g.useCases.join(', '),
    'Links: '+g.actorLinks.map(e=>e.from+' -> '+e.to).join('; '),
    'Include: '+g.includeLinks.map(e=>e.from+' -> '+e.to).join('; '),
    'Extend: '+g.extendLinks.map(e=>e.from+' -> '+e.to).join('; ')
  ].join('\n');
  if(k==='uml-class')return g.classes.map(c=>c.name+': '+c.members.join(', ')).join('\n')+(g.relations.length?'\nRelations:\n'+g.relations.map(r=>r.from+' '+r.type+' '+r.to+(r.label?' : '+r.label:'')).join('\n'):'');
  if(k==='quadrant')return g.items.map(e=>e.name+' | '+e.x+' | '+e.y).join('; ');
  if(k==='swimlane')return g.items.map(e=>e.lane+' | '+e.task).join('; ');
  if(k==='venn')return g.items.join(' | ');
  if(['kanban','comparison'].includes(k))return g.columns.map(c=>c.title+': '+c.items.join(', ')).join('; ');
  throw Error('Unsupported canvas diagram type: '+k);
}
function decorateCanvas(){
  const svg=$('rendered').querySelector('svg');if(!svg||!current)return;
  svg.dataset.canvasKind=current.kind;
  const slots=canvasSlotsFor(current),used=new Set(),byId=new Map(slots.map(s=>[s.id,s]));canvasSlots=byId;
  for(const text of svg.querySelectorAll('text')){
    const label=text.textContent?.trim();if(!label)continue;
    const matching=slots.filter(s=>[s.value,nodeLabel(s.value,16),nodeLabel(s.value,17),nodeLabel(s.value,18),nodeLabel(s.value,19),nodeLabel(s.value,20),nodeLabel(s.value,21),nodeLabel(s.value,22),nodeLabel(s.value,23),nodeLabel(s.value,24),nodeLabel(s.value,25),nodeLabel(s.value,26),nodeLabel(s.value,28),nodeLabel(s.value,30),nodeLabel(s.value,32),nodeLabel(s.value,35),nodeLabel(s.value,39),s.value.toUpperCase()].includes(label));
    if(!matching.length)continue;
    const slot=matching.find(s=>!used.has(s.id))||matching[0];used.add(slot.id);
    text.dataset.canvasSlot=slot.id;
    text.setAttribute('role','button');text.setAttribute('tabindex','0');
    text.setAttribute('aria-label',ui('Rediger ','Edit ')+slot.value);
    // Mind-map SVG labels intercept pointer clicks intended for the box beneath them.
    // Make the actual rectangular box the hit target instead.
    if(current.kind==='mindmap'){
      const rect=text.previousElementSibling;
      if(rect?.tagName.toLowerCase()==='rect'){
        rect.dataset.canvasSlot=slot.id;rect.setAttribute('role','button');rect.setAttribute('tabindex','0');rect.setAttribute('aria-label',ui('Rediger ','Edit ')+slot.value);
      }
    }
  }
  const canAdd=current.kind==='architecture'||current.kind==='mindmap';
  $('canvas-graph-tools').hidden=current.kind!=='architecture';
  $('canvas-add').hidden=!canAdd;
  $('canvas-add').textContent=current.kind==='architecture'?ui('Legg til boks','Add box'):ui('Legg til gren','Add branch');
  // One action row in architecture; preserve the same button for mind maps.
  const destination=current.kind==='architecture' ? $('canvas-graph-primary') : $('canvas-toolbar');
  if($('canvas-add').parentElement!==destination)destination.insertBefore($('canvas-add'),destination.firstChild);
  updateCanvasSelectionHighlight();
}
function closeCanvasEditor(){
  $('canvas-inline-editor').hidden=true;$('canvas-error').textContent='';canvasActiveSlot=null;canvasAdding=false;canvasWasDragged=false;
}
function showCanvasEditor(slotId=null,add=false){
  if(!current)return;
  const slot=add?null:canvasSlots.get(slotId);if(!add&&!slot)return;
  canvasActiveSlot=slotId;canvasAdding=add;
  const name=add?(current.kind==='mindmap'?ui('Ny gren','New branch'):ui('Ny boks','New box')):ui('Rediger ','Edit ')+slot.value;
  $('canvas-label').textContent=name;
  $('canvas-value').maxLength=add?(current.kind==='mindmap'?28:38):slot.max;
  $('canvas-value').value=add?'':slot.value;
  $('canvas-error').textContent='';$('canvas-inline-editor').hidden=false;
  $('canvas-value').focus();$('canvas-value').select();
}
function applyCanvasValue(value){
  const previous=structuredClone(current),g=structuredClone(current);
  if(canvasAdding){
    if(g.kind==='architecture'){
      if(g.nodes.length>=9)throw Error(ui('Maks 9 bokser.','Maximum 9 boxes.'));
      // Adding a box does not silently create a relationship.
      materializePositions();g.positions=structuredClone(current.positions);
      const newNodeId='n'+g.nodes.length;
      g.nodes.push({id:newNodeId,label:value,type:''});
      activeGraphNode=newNodeId;
    }else if(g.kind==='mindmap'){
      if(g.items.length>=8)throw Error(ui('Maks 8 grener.','Maximum 8 branches.'));
      g.items.push(value);
    }else throw Error('Cannot add this type of item.');
  }else{
    const slot=canvasSlots.get(canvasActiveSlot);if(!slot)throw Error('Select a label again.');slot.change(g,value);
  }
  const source=serializeCanvasGraph(g);
  if(source.length>2200)throw Error(ui('Maks 2200 tegn.','Maximum 2200 characters.'));
  const verified=parseInput(source,g.kind);
  if(g.nodes&&verified.nodes.length!==g.nodes.length)throw Error(ui('Ugyldig navn eller navn som finnes fra før.','Duplicate or invalid node name.'));
  if(g.kind==='architecture')verified.positions=g.positions;
  if(g.kind==='architecture'&&JSON.stringify(previous)!==JSON.stringify(verified))saveGraphHistory(previous);
  current=verified;$('prompt').value=source;currentSource=source;
  $('prompt').dispatchEvent(new Event('input',{bubbles:true}));
  generate();
  if(typeof syncGuidedFields==='function')syncGuidedFields();
}
$('canvas-inline-editor').addEventListener('submit',event=>{
  event.preventDefault();
  try{applyCanvasValue(limit($('canvas-value').value,$('canvas-value').maxLength));closeCanvasEditor();}
  catch(err){$('canvas-error').textContent=err.message||String(err);}
});
$('canvas-cancel').addEventListener('click',closeCanvasEditor);
$('canvas-add').addEventListener('click',()=>showCanvasEditor(null,true));

// Canvas controls use the same graph model and undo history as the advanced editor.
// Keep the controls inside .preview so fullscreen retains all editing capabilities.

let canvasSelectedEdgeKey=null;
const canvasEdgeIdentity=edge=>edge.from+'|'+edge.to;
function selectedCanvasEdge(){
 const select=$('canvas-edge-select');
 if(select.value==='')return null;
 const index=Number(select.value);
 if(!Number.isInteger(index)||index<0)return null;
 const edge=current?.kind==='architecture'?current.edges[index]:null;
 if(!edge||(edge.from!==activeGraphNode&&edge.to!==activeGraphNode))return null;
 return {index,edge};
}
let canvasDeleteArrowMode=false;
function updateCanvasSelectionHighlight(){
 const svg=$('rendered').querySelector('svg');
 if(!svg||current?.kind!=='architecture')return;
 for(const box of svg.querySelectorAll('[data-graph-node]'))box.classList.toggle('canvas-selected-box',box.dataset.graphNode===activeGraphNode);
 const selected=selectedCanvasEdge();
 for(const arrow of svg.querySelectorAll('[data-graph-edge-index]'))arrow.classList.toggle('canvas-selected-arrow',Boolean(selected&&Number(arrow.dataset.graphEdgeIndex)===selected.index));
}
function syncCanvasEdgeControls(){
 const selected=selectedCanvasEdge();
 canvasSelectedEdgeKey=selected?canvasEdgeIdentity(selected.edge):null;
 $('canvas-edge-label').value=selected?.edge.label||'';
 for(const id of ['canvas-edge-label','canvas-edge-update','canvas-edge-reverse'])$(id).disabled=!selected;
 $('canvas-edge-delete').disabled=!current?.edges?.length;
 $('canvas-edge-delete').setAttribute('aria-pressed',String(canvasDeleteArrowMode));
 updateCanvasSelectionHighlight();
}
function syncCanvasGraphTools(){
 if(current?.kind!=='architecture'){$('canvas-graph-tools').hidden=true;return;}
 $('canvas-graph-tools').hidden=false;
 const selected=current.nodes.find(n=>n.id===activeGraphNode)||current.nodes[0];
 activeGraphNode=selected.id;
 refillOptions($('canvas-node-select'),current.nodes,n=>n.label);
 $('canvas-node-select').value=selected.id;
 $('canvas-node-type').value=selected.type||'';
 const options=current.edges.flatMap((edge,i)=>(edge.from===selected.id||edge.to===selected.id)?[{
  id:String(i),key:canvasEdgeIdentity(edge),
  label:current.nodes.find(n=>n.id===edge.from).label+' → '+current.nodes.find(n=>n.id===edge.to).label+(edge.label?' ('+edge.label+')':'')
 }]:[]);
 const select=$('canvas-edge-select');select.replaceChildren();
 const placeholder=document.createElement('option');placeholder.value='';placeholder.textContent=ui('Velg en pil …','Choose an arrow …');
 select.appendChild(placeholder);
 for(const edge of options){const option=document.createElement('option');option.value=edge.id;option.textContent=edge.label;select.appendChild(option);}
 const remembered=options.find(e=>e.key===canvasSelectedEdgeKey);
 select.value=remembered?remembered.id:'';
 if(!remembered)canvasSelectedEdgeKey=null;
 syncCanvasEdgeControls();
 $('canvas-delete-node').disabled=current.nodes.length<=2;
 $('canvas-undo').disabled=!graphUndoStack.length;$('canvas-redo').disabled=!graphRedoStack.length;
 $('canvas-connect').setAttribute('aria-pressed',String(Boolean(connectSource)));
 $('canvas-connect').textContent=ui('Koble bokser','Connect boxes');
 $('canvas-cancel-action').hidden=!Boolean(connectSource||canvasDeleteArrowMode);
 $('canvas-snap').checked=$('graph-snap').checked;
 const selectedArrow=selectedCanvasEdge();
 const name=id=>current.nodes.find(n=>n.id===id)?.label||'';
 let selection=ui('Valgt boks: ','Selected box: ')+selected.label;
 if(selectedArrow)selection=ui('Valgt pil: ','Selected arrow: ')+name(selectedArrow.edge.from)+' → '+name(selectedArrow.edge.to);
 if(connectSource)selection=ui('Koble fra ','Connect from ')+name(connectSource)+ui(': Klikk målboksen.',' : click destination box.');
 if(canvasDeleteArrowMode)selection=ui('Klikk pilen du vil slette.','Click the arrow to delete.');
 $('canvas-selection').textContent=selection;
 updateCanvasSelectionHighlight();
}
function selectCanvasEdgeOnDiagram(index){
 const edge=current?.kind==='architecture'?current.edges[index]:null;
 if(!edge)return false;
 // Clicking the line may change focus to its source if another box is active.
 if(activeGraphNode!==edge.from&&activeGraphNode!==edge.to)activeGraphNode=edge.from;
 canvasSelectedEdgeKey=canvasEdgeIdentity(edge);
 syncCanvasGraphTools();
 $('canvas-edge-select').value=String(index);
 syncCanvasEdgeControls();
 return true;
}
function removeCanvasNode(){
 if(current?.kind!=='architecture')return;
 applyGraphEdit(()=>{
  if(current.nodes.length<=2)throw Error(ui('Minst to bokser må beholdes.','Keep at least two boxes.'));
  const removed=activeGraphNode;
  materializePositions();
  const remaining=current.nodes.filter(n=>n.id!==removed);
  const idMap=Object.fromEntries(remaining.map((n,i)=>[n.id,'n'+i]));
  const positions=Object.fromEntries(remaining.map(n=>[idMap[n.id],current.positions[n.id]]));
  const edges=current.edges.filter(e=>e.from!==removed&&e.to!==removed).map(e=>({...e,from:idMap[e.from],to:idMap[e.to]}));
  current.nodes=remaining.map(n=>({...n,id:idMap[n.id]}));
  current.edges=edges;current.positions=positions;
  activeGraphNode=current.nodes[0].id;connectSource='';canvasSelectedEdgeKey=null;canvasDeleteArrowMode=false;
 });
 closeCanvasEditor();
}
$('canvas-node-select').addEventListener('change',event=>{activeGraphNode=event.target.value;connectSource='';canvasDeleteArrowMode=false;canvasSelectedEdgeKey=null;refreshGraphEditor();});
$('canvas-rename').addEventListener('click',()=>showCanvasEditor('nodes:'+current.nodes.findIndex(n=>n.id===activeGraphNode)));
$('canvas-connect').addEventListener('click',()=>{
 connectSource=connectSource?'':activeGraphNode;
 canvasDeleteArrowMode=false;
 graphMessage(connectSource?ui('Klikk boksen som skal motta pilen.','Click the destination box.'):ui('Avbrutt.','Cancelled.'));
 syncCanvasGraphTools();
});
$('canvas-delete-node').addEventListener('click',removeCanvasNode);
$('canvas-undo').addEventListener('click',()=>restoreGraphHistory(graphUndoStack,graphRedoStack));
$('canvas-redo').addEventListener('click',()=>restoreGraphHistory(graphRedoStack,graphUndoStack));
$('canvas-save-type').addEventListener('click',()=>{
 $('graph-type').value=$('canvas-node-type').value;
 $('graph-type').dispatchEvent(new Event('change',{bubbles:true}));
});
$('canvas-edge-select').addEventListener('change',()=>{const chosen=selectedCanvasEdge();canvasSelectedEdgeKey=chosen?canvasEdgeIdentity(chosen.edge):null;syncCanvasGraphTools();});
function selectLegacyEdge(){
 const chosen=selectedCanvasEdge();
 if(!chosen){graphMessage(ui('Velg en pil som tilhører boksen.','Select an arrow connected to this box.'),true);return false;}
 $('graph-edge').value=String(chosen.index);
 $('graph-edge').dispatchEvent(new Event('change'));
 return true;
}
$('canvas-edge-update').addEventListener('click',()=>{
 if(!selectLegacyEdge())return;
 $('graph-link-label').value=$('canvas-edge-label').value;
 $('graph-update').click();
});
$('canvas-edge-reverse').addEventListener('click',()=>{if(!selectLegacyEdge())return;const chosen=selectedCanvasEdge();canvasSelectedEdgeKey=canvasEdgeIdentity({from:chosen.edge.to,to:chosen.edge.from});$('graph-reverse').click();});
function deleteSelectedCanvasArrow(){
 const selected=selectedCanvasEdge();
 if(!selected)return false;
 const key=canvasEdgeIdentity(selected.edge);
 canvasSelectedEdgeKey=null;
 canvasDeleteArrowMode=false;
 applyGraphEdit(()=>{
  const index=current.edges.findIndex(edge=>canvasEdgeIdentity(edge)===key);
  if(index<0)throw Error(ui('Pilen finnes ikke lenger.','The arrow no longer exists.'));
  materializePositions();current.edges.splice(index,1);
 });
 return true;
}
$('canvas-edge-delete').addEventListener('click',()=>{
 if(current?.kind!=='architecture'||!current.edges.length)return;
 if(deleteSelectedCanvasArrow())return;
 canvasDeleteArrowMode=!canvasDeleteArrowMode;
 connectSource='';
 graphMessage(canvasDeleteArrowMode?ui('Klikk pilen du vil slette.','Click the arrow you want to delete.'):ui('Avbrutt.','Cancelled.'));
 syncCanvasGraphTools();
});
$('canvas-cancel-action').addEventListener('click',()=>{
 connectSource='';canvasDeleteArrowMode=false;syncCanvasGraphTools();
 graphMessage(ui('Avbrutt.','Cancelled.'));
});
$('canvas-snap').addEventListener('change',e=>{$('graph-snap').checked=e.target.checked;});
$('canvas-layout-reset').addEventListener('click',()=>$('graph-layout-reset').click());
$('canvas-project-save').addEventListener('click',()=>$('graph-project-save').click());
$('canvas-project-open').addEventListener('click',()=>$('graph-project-open').click());

document.addEventListener('keydown',event=>{
 if(event.key==='Escape'&&(connectSource||canvasDeleteArrowMode)){connectSource='';canvasDeleteArrowMode=false;syncCanvasGraphTools();graphMessage(ui('Avbrutt.','Cancelled.'));}
});
$('rendered').addEventListener('click',event=>{

 if(canvasWasDragged){canvasWasDragged=false;return;}
 const edge=event.target.closest?.('[data-graph-edge-index]');
 if(edge&&current?.kind==='architecture'){
  if(!selectCanvasEdgeOnDiagram(Number(edge.dataset.graphEdgeIndex)))return;
  if(canvasDeleteArrowMode){canvasDeleteArrowMode=false;deleteSelectedCanvasArrow();}
  return;
 }
 if(canvasDeleteArrowMode)return;
 const target=event.target.closest?.('[data-canvas-slot]');if(!target)return;
 showCanvasEditor(target.dataset.canvasSlot);
});
$('rendered').addEventListener('keydown',event=>{
  if(!['Enter',' '].includes(event.key))return;
  if(connectSource&&current?.kind==='architecture')return;
  const edge=event.target.closest?.('[data-graph-edge-index]');
  if(edge&&current?.kind==='architecture'){
   event.preventDefault();if(!selectCanvasEdgeOnDiagram(Number(edge.dataset.graphEdgeIndex)))return;
   if(canvasDeleteArrowMode){canvasDeleteArrowMode=false;deleteSelectedCanvasArrow();}
   return;
  }
  const target=event.target.closest?.('[data-canvas-slot]');if(!target)return;
  event.preventDefault();showCanvasEditor(target.dataset.canvasSlot);
});

function generate(){
 try{
  const d=getDesign($('kind').value),source=$('prompt').value;
  let g;
  if(current?.kind===d.id && currentSource===source)g=current;
  else{
   g=parseInput(source,d.id);
   if(current?.kind==='architecture'&&g.kind==='architecture'&&current.positions&&g.nodes.length===current.nodes.length&&g.nodes.every((n,i)=>normal(n.label)===normal(current.nodes[i].label)))g.positions=current.positions;
  }
  if(g!==current){graphUndoStack.length=0;graphRedoStack.length=0;connectSource='';canvasSelectedEdgeKey=null;canvasDeleteArrowMode=false;}
  current=g;currentSource=source;
  $('rendered').innerHTML=svgFor(g,g.kind==='architecture');
  $('download').disabled=false;
  for(const id of ['export-png','export-pdf','export-pptx','print-diagram'])$(id).disabled=false;
  $('status').className='';
  const count=g.nodes?`${g.nodes.length} ${ui('noder','nodes')} · ${g.edges.length} ${ui('koblinger','links')}`:g.items?`${g.items.length} ${ui('elementer','items')}`:g.events?`${g.events.length} ${ui('meldinger','messages')}`:g.columns?`${g.columns.length} ${ui('kolonner','columns')}`:g.classes?`${g.classes.length} ${ui('klasser','classes')} · ${g.relations.length} ${ui('relasjoner','relations')}`:g.actors?`${g.actors.length} ${ui('aktører','actors')} · ${g.useCases.length} ${ui('brukstilfeller','use cases')}`:g.leftActor?`${g.leftActor} / ${g.rightActor} · ${g.leftCases.length+g.rightCases.length+g.sharedCases.length} brukstilfeller`:ui('Klar','Ready');
  $('status').textContent=`${d.name}: ${count}. `+(g.kind==='architecture'&&!g.edges.length?ui('Ingen forbindelser er antatt. Legg til koblinger i redigeringspanelet eller skriv ->.','No connections inferred. Add connections in the editor or use ->.'):ui('Forhåndsvisningen er oppdatert.','Preview updated.'));
  $('preview-heading').textContent=d.name+'.html';refreshGraphEditor();decorateCanvas();
 }catch(err){
  $('download').disabled=true;
  for(const id of ['export-png','export-pdf','export-pptx','print-diagram'])$(id).disabled=true;
  $('status').className='error';
  const message=LANGUAGE==='en'?englishError(err.message):err.message||'Kunne ikke lage diagram.';
  $('status').textContent=message+(current?ui(' Siste gyldige diagram vises fortsatt, men eksport er deaktivert til feilen er rettet.',' The last valid diagram is still displayed; exports are disabled until the error is fixed.'):'');
  if(!current){$('rendered').textContent='';$('preview-heading').textContent=ui('Ingen gyldig forhåndsvisning','No valid preview');}
  $('graph-editor').hidden=true;
 }
}
// SVG pointer coordinates are scaled from the current viewBox; the persistent host owns pointer capture.
$('rendered').addEventListener('pointerdown',event=>{
 // Handle SVG arrows at pointerdown: a subsequent click can be lost or retargeted
 // when the graph redraws. This works with mouse, touch/pens and Playwright.
 const arrow=event.target.closest?.('[data-graph-edge-index]');
 if(arrow&&current?.kind==='architecture'&&event.button===0){
  canvasWasDragged=false;
  const index=Number(arrow.dataset.graphEdgeIndex);
  if(selectCanvasEdgeOnDiagram(index)&&canvasDeleteArrowMode){
   canvasDeleteArrowMode=false;
   deleteSelectedCanvasArrow();
  }
  return;
 }
 const target=event.target.closest?.('[data-graph-node]');
 if(!target||current?.kind!=='architecture'||event.button!==0)return;
  canvasSelectedEdgeKey=null;
  activeGraphNode=target.dataset.graphNode;canvasWasDragged=false;
  syncCanvasGraphTools();
  if(connectSource){

  const source=connectSource;connectSource='';
  if(source!==activeGraphNode)applyGraphEdit(()=>createGraphConnection(source,activeGraphNode));
  else graphMessage(ui('Velg en annen node.','Select another node.'));
  refreshGraphEditor();return;
 }
 const before=structuredClone(current);materializePositions();
 const position=current.positions[activeGraphNode],svg=$('rendered').querySelector('svg');
 const rect=svg.getBoundingClientRect(),ratio=svg.viewBox.baseVal.width/rect.width;
 pointerDrag={id:activeGraphNode,x:position.x,y:position.y,clientX:event.clientX,clientY:event.clientY,ratio,before,editSlot:event.target.closest?.('[data-canvas-slot]')?.dataset.canvasSlot||null};
 $('rendered').setPointerCapture(event.pointerId);
  syncCanvasGraphTools();
  $('graph-node').value=activeGraphNode;
  const selected=current.nodes.find(n=>n.id===activeGraphNode);
  $('graph-name').value=selected.label;$('graph-type').value=selected.type||'';
});
$('rendered').addEventListener('pointermove',event=>{
 if(!pointerDrag||current?.kind!=='architecture')return;
 const {id,x,y,clientX,clientY,ratio}=pointerDrag;
 if(Math.hypot(event.clientX-clientX,event.clientY-clientY)>5)canvasWasDragged=true;
  current.positions[id]={x:Math.min(2400,Math.max(24,Math.round(x+(event.clientX-clientX)*ratio))),y:Math.min(1800,Math.max(110,Math.round(y+(event.clientY-clientY)*ratio)))};
 redrawGraph();
});
function endDrag(cancelled=false){if(!pointerDrag)return;const {before,id,x,y,editSlot}=pointerDrag;pointerDrag=null;const pos=current.positions[id];if(pos.x===x&&pos.y===y){if(!cancelled&&editSlot)showCanvasEditor(editSlot);return;}if($('graph-snap').checked){pos.x=Math.max(24,Math.round(pos.x/20)*20);pos.y=Math.max(110,Math.round(pos.y/20)*20);redrawGraph();}saveGraphHistory(before);refreshGraphEditor();graphMessage(ui('Posisjonen er oppdatert. Last ned prosjektfilen for å lagre redigeringen.','Position updated. Download the project file to save the edit.'));}
$('rendered').addEventListener('pointerup',()=>endDrag());$('rendered').addEventListener('pointercancel',()=>endDrag(true));
$('rendered').addEventListener('keydown',event=>{
 const target=event.target.closest?.('[data-graph-node]');if(!target||current?.kind!=='architecture')return;
 if(activeGraphNode!==target.dataset.graphNode){activeGraphNode=target.dataset.graphNode;canvasSelectedEdgeKey=null;syncCanvasGraphTools();}
 if(connectSource&&['Enter',' '].includes(event.key)){
  event.preventDefault();const source=connectSource;connectSource='';
  if(source!==activeGraphNode)applyGraphEdit(()=>createGraphConnection(source,activeGraphNode));
  else graphMessage(ui('Velg en annen boks.','Choose another box.'));
  syncCanvasGraphTools();return;
 }
 if(event.key==='Delete') {event.preventDefault();removeCanvasNode();return;}
 syncCanvasGraphTools();
 const dirs={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
 if(!dirs[event.key])return;event.preventDefault();
 saveGraphHistory(current);materializePositions();const p=current.positions[activeGraphNode],step=event.shiftKey?20:5,[dx,dy]=dirs[event.key];
 p.x=Math.min(2400,Math.max(24,p.x+dx*step));p.y=Math.min(1800,Math.max(110,p.y+dy*step));
 refreshGraphEditor();$('rendered').querySelector(`[data-graph-node="${activeGraphNode}"]`)?.focus();
});
$('graph-undo').addEventListener('click',()=>restoreGraphHistory(graphUndoStack,graphRedoStack));
$('graph-redo').addEventListener('click',()=>restoreGraphHistory(graphRedoStack,graphUndoStack));
$('graph-node').addEventListener('change',event=>{activeGraphNode=event.target.value;canvasSelectedEdgeKey=null;refreshGraphEditor()});
$('graph-type').addEventListener('change',()=>applyGraphEdit(()=>{
 const value=$('graph-type').value.trim();if(value){limit(value,24);if(/[{}\n]/.test(value))throw Error('Node type cannot contain braces.');}
 current.nodes.find(n=>n.id===activeGraphNode).type=value;
}));
$('graph-name').addEventListener('change',()=>applyGraphEdit(()=>{
 const name=upper(limit($('graph-name').value));
 if(current.nodes.some(n=>n.id!==activeGraphNode&&normal(n.label)===normal(name)))throw Error('Duplicate node name.');
 current.nodes.find(n=>n.id===activeGraphNode).label=name;
}));
$('graph-add').addEventListener('click',()=>applyGraphEdit(()=>createGraphConnection($('graph-from').value,$('graph-to').value,($('graph-link-label').value||'').trim())));
$('graph-edge').addEventListener('change',()=>{
 const e=current?.edges?.[Number($('graph-edge').value)];if(!e)return;
 $('graph-from').value=e.from;$('graph-to').value=e.to;$('graph-link-label').value=e.label||'';
});
$('graph-update').addEventListener('click',()=>applyGraphEdit(()=>{
 const i=Number($('graph-edge').value),old=current.edges[i];if(!old)throw Error('Select a connection.');
 const from=$('graph-from').value,to=$('graph-to').value,label=$('graph-link-label').value.trim();
 if(from===to||/[;\n\[\]]/.test(label))throw Error('Invalid connection.');
 const updated=current.edges.map((e,k)=>k===i?{from,to,label}:e);
 if(new Set(updated.map(e=>e.from+'|'+e.to)).size!==updated.length||!graphIsAcyclic(current.nodes,updated))throw Error(ui('Duplisert kobling eller syklus.','Duplicate or cyclic connection.'));
 materializePositions();current.edges=updated;
}));
$('graph-delete').addEventListener('click',()=>applyGraphEdit(()=>{
 const i=Number($('graph-edge').value);if(!Number.isInteger(i)||i<0||i>=current.edges.length)throw Error('Select a connection.');
 materializePositions();current.edges.splice(i,1);
}));
$('graph-reverse').addEventListener('click',()=>applyGraphEdit(()=>{
 const i=Number($('graph-edge').value),e=current.edges[i];if(!e)throw Error('Select a connection.');
 const updated=current.edges.map((r,k)=>k===i?{...r,from:r.to,to:r.from}:r);
 if(!graphIsAcyclic(current.nodes,updated))throw Error(ui('Dette ville skape en syklus.','This would create a cycle.'));
 materializePositions();current.edges=updated;
}));
$('graph-connect').addEventListener('click',()=>{
 connectSource=activeGraphNode;graphMessage(ui('Velg en annen node i diagrammet for å koble dem sammen.','Select another node in the diagram to connect them.'));
});
$('graph-layout-reset').addEventListener('click',()=>applyGraphEdit(()=>{delete current.positions;}));
$('graph-project-save').addEventListener('click',()=>{
 if(current?.kind!=='architecture')return;
 const data={format:'diagramstudio-project',version:1,kind:'architecture',nodes:current.nodes,edges:current.edges,positions:current.positions||{}};
 const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');
 a.href=url;a.download='diagramstudio-project.json';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
 graphMessage(ui('Prosjektfilen er lastet ned.','Project file downloaded.'));
});
$('graph-project-open').addEventListener('click',()=> $('graph-project-load').click());
$('graph-project-load').addEventListener('change',async event=>{
 const file=event.target.files?.[0];event.target.value='';if(!file)return;
 try{
  if(file.size>100_000)throw Error('Project file is too large.');
  const project=validateProjectGraph(JSON.parse(await file.text()));
  $('kind').value='architecture';activeKind='architecture';current=project;
  $('prompt').value=serializeArchitecture(project);currentSource=$('prompt').value;
  activeGraphNode=project.nodes[0].id;graphUndoStack.length=0;graphRedoStack.length=0;generate();graphMessage(ui('Prosjektet er lastet inn.','Project loaded.'));
 }catch(err){graphMessage(err.message||String(err),true);}
});
addCards();
const previewRoot=document.querySelector('.ds-page .preview');
const fitToggle=$('preview-fit');
// The preview shortcut must reveal the closed external editor before navigating to it.
$('graph-editor-link').addEventListener('click',()=>{$('editor').open=true;});
function setPreviewFit(fit){
 previewRoot.classList.toggle('is-fit',fit);
 fitToggle.setAttribute('aria-pressed',String(fit));
 fitToggle.textContent=fit?ui('Vis original størrelse','Actual size'):ui('Tilpass diagram','Fit diagram');
}
setPreviewFit(true);
fitToggle.addEventListener('click',()=>setPreviewFit(!previewRoot.classList.contains('is-fit')));
const fullscreenToggle=$('preview-fullscreen');
fullscreenToggle.hidden=typeof previewRoot.requestFullscreen!=='function'||typeof document.exitFullscreen!=='function';
function syncPreviewFullscreen(){
 const isFullscreen=document.fullscreenElement===previewRoot;
 fullscreenToggle.setAttribute('aria-pressed',String(isFullscreen));
 fullscreenToggle.textContent=isFullscreen?ui('Avslutt fullskjerm','Exit fullscreen'):ui('Fullskjerm','Fullscreen');
}
fullscreenToggle.addEventListener('click',async()=>{
 try{
  if(document.fullscreenElement===previewRoot)await document.exitFullscreen();
  else if(!document.fullscreenElement)await previewRoot.requestFullscreen();
 }catch(err){$('status').textContent=ui('Fullskjerm er ikke tilgjengelig i denne nettleseren.','Fullscreen is unavailable in this browser.');}
});
document.addEventListener('fullscreenchange',syncPreviewFullscreen);
syncPreviewFullscreen();
$('kind').addEventListener('change',e=>choose(e.target.value,false,false));
$('generate').addEventListener('click',generate);
$('prompt').addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key==='Enter')generate()});
$('download').addEventListener('click',()=>{if(!current)return;const blob=new Blob([standaloneHtml(current)],{type:'text/html;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='diagram-'+current.kind+'.html';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)});
choose('architecture',true);
