/* Native UI controls preserve the static deployment and original lab logic. */
(()=>{
 const labels={
  en:{search:'Search',placeholder:'Search sections or components',theme:'Change theme',menu:'Menu',close:'Close',skip:'Skip to content',empty:'No results',zoom:'Topology zoom',reset:'Reset zoom'},
  es:{search:'Buscar',placeholder:'Buscar secciones o componentes',theme:'Cambiar tema',menu:'Menú',close:'Cerrar',skip:'Saltar al contenido',empty:'Sin resultados',zoom:'Zoom de topología',reset:'Restablecer zoom'},
  pt:{search:'Buscar',placeholder:'Buscar seções ou componentes',theme:'Alterar tema',menu:'Menu',close:'Fechar',skip:'Ir ao conteúdo',empty:'Sem resultados',zoom:'Zoom da topologia',reset:'Redefinir zoom'}
 };
 const msg=k=>labels[lang][k];
 const header=document.querySelector('.nav'), nav=header.querySelector('nav'), language=header.querySelector('.language');
 const make=(tag,cls,txt)=>{const el=document.createElement(tag);el.className=cls||'';if(txt)el.textContent=txt;return el;};
 const button=(cls,symbol)=>{const el=make('button','ui-button '+cls);el.type='button';const icon=make('span','symbol',symbol);icon.setAttribute('aria-hidden','true');el.append(icon);return el;};
 const skip=make('a','skip-link');skip.href='#home';document.body.prepend(skip);
 const tools=make('div','nav-tools'), search=button('command-trigger','⌕'), searchLabel=make('span','button-label'), shortcut=make('kbd','','Ctrl K'), theme=button('theme-toggle','◐'), menu=button('menu-toggle','☰');
 search.append(searchLabel,shortcut);nav.id='portfolio-nav';menu.setAttribute('aria-controls',nav.id);menu.setAttribute('aria-expanded','false');
 tools.append(search,theme,language,menu);header.append(tools);
 let preference;try{preference=localStorage.getItem('portfolio-theme')}catch{}
 function setTheme(value){document.documentElement.dataset.theme=value;theme.firstChild.textContent=value==='dark'?'☀':'☾';theme.setAttribute('aria-pressed',String(value==='light'));try{localStorage.setItem('portfolio-theme',value)}catch{}}
 setTheme(['light','dark'].includes(preference)?preference:'dark');
 theme.onclick=()=>setTheme(document.documentElement.dataset.theme==='dark'?'light':'dark');
 menu.onclick=()=>{const open=header.dataset.open!=='true';header.dataset.open=String(open);menu.setAttribute('aria-expanded',String(open))};
 nav.addEventListener('click',()=>{header.dataset.open='false';menu.setAttribute('aria-expanded','false')});
 const dialog=make('dialog','ui-dialog');dialog.setAttribute('aria-label',msg('search'));
 const head=make('div','command-head'),input=make('input',''),close=button('command-close','×'),results=make('div','command-results');
 input.type='search';input.autocomplete='off';input.setAttribute('role','combobox');input.setAttribute('aria-controls','command-results');input.setAttribute('aria-expanded','true');results.id='command-results';results.setAttribute('role','listbox');head.append(input,close);dialog.append(head,results);document.body.append(dialog);
 let entries=[],active=0,previous;
 const normalized=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 function choices(){const sections=[...nav.querySelectorAll('a')].map(a=>({label:a.textContent,run:()=>{location.hash=a.hash}}));return sections.concat(Object.entries(topologyTools).map(([key,item])=>({label:item.name+' — '+tr(item.kind),run:()=>{location.hash='architecture';showTool(key,true)}})))}
 function highlight(){[...results.querySelectorAll('button')].forEach((b,i)=>{b.setAttribute('aria-selected',String(i===active));if(i===active){input.setAttribute('aria-activedescendant',b.id);b.scrollIntoView({block:'nearest'})}});if(!entries.length)input.removeAttribute('aria-activedescendant')}
 function run(i){if(!entries[i])return;dialog.close();entries[i].run()}
 function renderResults(){entries=choices().filter(x=>normalized(x.label).includes(normalized(input.value)));active=0;results.replaceChildren();entries.forEach((entry,i)=>{const b=make('button','command-result',entry.label);b.type='button';b.id='command-option-'+i;b.setAttribute('role','option');b.tabIndex=-1;b.onclick=()=>run(i);results.append(b)});if(!entries.length)results.append(make('p','command-empty',msg('empty')));highlight()}
 function open(){if(dialog.open)return;previous=document.activeElement;input.value='';dialog.showModal();renderResults();input.focus()}
 search.onclick=open;close.onclick=()=>dialog.close();dialog.addEventListener('close',()=>previous?.focus());input.addEventListener('input',renderResults);input.addEventListener('keydown',event=>{if(event.key==='ArrowDown'||event.key==='ArrowUp'){event.preventDefault();if(entries.length)active=(active+(event.key==='ArrowDown'?1:-1)+entries.length)%entries.length;highlight()}if(event.key==='Enter'){event.preventDefault();run(active)}});
 document.addEventListener('keydown',event=>{if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='k'){event.preventDefault();open()}});
 let zoom=100;
 function improveTopology(){const map=topoRoot.querySelector('.topo-map');if(!map||map.parentElement.classList.contains('topo-map-viewport'))return;const viewport=make('div','topo-map-viewport');viewport.tabIndex=0;viewport.setAttribute('aria-label',msg('zoom'));map.before(viewport);viewport.append(map);
  const toolbar=make('div','topo-toolbar'),group=make('div','topo-toolbar-group'),minus=button('zoom-out','−'),plus=button('zoom-in','+'),reset=button('zoom-reset','↺'),readout=make('output','');minus.setAttribute('aria-label',msg('zoom')+' −');plus.setAttribute('aria-label',msg('zoom')+' +');reset.setAttribute('aria-label',msg('reset'));reset.title=msg('reset');group.append(minus,readout,plus,reset);toolbar.append(make('small','note',msg('zoom')),group);topoRoot.querySelector('.topo-layout').before(toolbar);
  function apply(){map.style.zoom=zoom/100;map.style.minWidth=zoom>100?'520px':'0';readout.textContent=zoom+'%';minus.disabled=zoom<=75;plus.disabled=zoom>=150;}
  minus.onclick=()=>{zoom=Math.max(75,zoom-25);apply()};plus.onclick=()=>{zoom=Math.min(150,zoom+25);apply()};reset.onclick=()=>{zoom=100;apply()};apply();
 }
 function translate(){skip.textContent=msg('skip');searchLabel.textContent=msg('search');for(const [el,key] of [[search,'search'],[theme,'theme'],[menu,'menu'],[close,'close'],[dialog,'search']]){el.setAttribute('aria-label',msg(key));el.title=msg(key)}input.placeholder=msg('placeholder');input.setAttribute('aria-label',msg('placeholder'));improveTopology();if(dialog.open)renderResults()}
 e('language').addEventListener('change',translate);translate();
 const mark=()=>{const anchors=[...nav.querySelectorAll('a')];let current='',nearest=-Infinity;for(const a of anchors){const target=document.querySelector(a.hash);const top=target?.getBoundingClientRect().top;if(top<=180&&top>nearest){nearest=top;current=a.hash}}anchors.forEach(a=>{if(a.hash===current)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current')})};
 addEventListener('scroll',mark,{passive:true});addEventListener('hashchange',mark);mark();
})();

