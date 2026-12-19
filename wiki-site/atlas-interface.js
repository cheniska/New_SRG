// One toolbar for standalone pages. Keep the renderer's native filters and listeners.
(function mountAtlas(world,names){
 const $=id=>document.getElementById(id);
 const custom=!!$('extra'), main=document.querySelector('main.atlas');
 const options={
  borea:['Грондары',{BO1:['Лёд','ice'],BO2:['Геотермальные поля','heat'],BO3:['Сейсмическая активность','seismic'],BO4:['Послевоенные государства','states2100'],BO5:['Регионы и автономии','regions3290']}],
  scylla:['Ксеноподы',{SC1:['Шельф и морское дно','seafloor'],SC2:['Приливы и побережье','coastalExposure','tidalLoad'],SC3:['Солёность','salinity'],SC4:['Плотность по средам','censusDensity'],SC5:['Подводные связи','transport','underTransport'],SC6:['Аквакультура','agriculture','aquaculture'],SC7:['Кланы','clanRoots']}],
  tsremin:['Ндзераки',{TS1:['Микосферные равнины','C03'],TS2:['Древние структуры','G03'],TS3:['Морские проходы','W02'],TS4:['Агломерации и подвоз','T03']}],
 };
 function setup(){
  const menu=custom?$('layer'):$('atlasIndex'),layer=$('layer');
  if(!menu)return false;
  const plugins=$('extra')||document.createElement('select'), tools=document.querySelector('.atlas-tools');
  const max=custom?$('maxZoom'):document.createElement('button');
  if(!custom){const original=menu.nextElementSibling;original.hidden=true;max.onclick=()=>original.click()}
  const title=custom?plugins.parentElement.firstChild.textContent:options[world][0];
  const variants=custom?{}:options[world][1];
  const fire=el=>el.dispatchEvent(new Event('change',{bubbles:true}));
  const change=(el,v)=>{el.value=v;fire(el)};
  const stage=$('stage'),row=document.createElement('div'),toolsRow=document.createElement('div');
  row.className='controls atlas-primary';toolsRow.className='atlas-actions';
  const details=document.createElement('details');
  details.className='atlas-filters';
  details.innerHTML='<summary>Слои и фильтры</summary>';
  const grid=$('grid'),air=$('atmosphere'),exportRow=document.createElement('div');
  exportRow.className='texture-action atlas-export';
  const right=document.createElement('div');right.className='atlas-buttons';
  function label(name,el,parent=row){
   const wrap=document.createElement('label');wrap.append(name,el);parent.append(wrap);return wrap
  }
  function toggle(text,el){
   const wrap=document.createElement('label');wrap.className='grid-toggle';wrap.append(el,text);right.append(wrap);return wrap
  }
  function button(id,text,hint){
   const el=$(id)||document.createElement('button');el.id=id;el.type='button';el.textContent=text;el.title=hint;el.setAttribute('aria-label',hint);return el
  }
  for(const [id,title] of [['plus','Приблизить'],['minus','Отдалить'],['reset','Обзор'],['full','На весь экран']]){
   if($(id))$(id).setAttribute('aria-label',title)
  }
  const prev=button('prev','←','Предыдущая карта'),next=button('next','→','Следующая карта');
  const gridLabel=grid.closest('label'),size=$('resolution');
  gridLabel?.remove();size.closest('label')?.remove();
  if(custom){
   $('air').remove();layer.parentElement.remove();plugins.parentElement.remove();
  }
  menu.removeAttribute('style');menu.dataset.maps='common';plugins.dataset.maps='extra';
  menu.options[0].text='Выберите карту';
  for(let opt of menu.options)if(names[opt.value])opt.text=opt.value+' · '+names[opt.value];
  label('Общие карты',menu);label(title,plugins);
  toggle('Сетка',grid);
  if(custom)toggle('Атмосфера',air).id='air';
  else{
   plugins.id='extra';plugins.add(new Option('Выберите карту',''));plugins.options[0].disabled=true;
   for(const [code,[name]] of Object.entries(variants))plugins.add(new Option(code+' · '+name,code));
   air.hidden=true;right.append(air);
   const atmosphere=document.createElement('input');atmosphere.type='checkbox';
   const wrap=toggle('Атмосфера',atmosphere);
   const sync=()=>{
    wrap.hidden=layer.value!=='day';
    atmosphere.checked=air.getAttribute('aria-pressed')==='true';
   };
   atmosphere.onchange=()=>air.click();
   new MutationObserver(sync).observe(air,{attributes:true,attributeFilter:['aria-pressed']});
   for(const el of [menu,layer,plugins])el.addEventListener('change',()=>queueMicrotask(sync));
   sync();
   const clear=()=>{plugins.value=''};
   // A map may have several native filters. Keep those controls within reach.
   plugins.addEventListener('change',()=>{if(world==='scylla'||plugins.value==='TS4')details.open=true});
   layer.addEventListener('change',clear);
   menu.addEventListener('change',()=>{clear();if(menu.value==='T03')details.open=true});
   plugins.onchange=()=>{
    const code=plugins.value;if(!code)return;
    const [,mode,variant]=variants[code];
    if(names[mode])change(menu,mode);else change(layer,mode);
    if(variant)change($('variant'),variant);
    plugins.value=code;menu.value='';
    if(world==='scylla'&&['SC2','SC4','SC7'].includes(code))details.open=true
   };
   const codes=[...Object.keys(names),...Object.keys(variants)];
   for(const [el,d] of [[prev,-1],[next,1]])el.onclick=()=>{
    const i=codes.indexOf(plugins.value||menu.value);
    const code=codes[((i<0&&d<0?0:i)+d+codes.length)%codes.length];
    change(names[code]?menu:plugins,code)
   };
   air.addEventListener('click',()=>{
    if(['V01','V02'].includes(menu.value))menu.value=air.getAttribute('aria-pressed')==='true'?'V01':'V02'
   })
  }
  max.textContent='500 м/пикс';max.id='maxZoom';
  toolsRow.append(prev,next,max,right);
  for(const [id,t] of [['downloadView','Скачать видимый участок PNG'],['downloadTexture','Скачать плоскую карту (PNG, 2:1)']]){
   const b=$(id);b.textContent=t;if(id==='downloadTexture')exportRow.append(size);exportRow.append(b)
  }
  const readout=main.querySelector('.readout');readout.after(exportRow);
  for(const el of [...main.children]){
   if(el===stage)break;
   if(el.matches('.controls,.settlement-search,.texture-action,.map-filters,.atlas-tools,form')){
    if(el.querySelector('button,select,input,output'))details.append(el);else el.remove()
   }
  }
  stage.before(row,toolsRow,details);
  const css=document.createElement('style');
  css.textContent=`
  .atlas-primary label{min-width:0;flex:1 1 36%}.atlas-primary label:first-child{flex-grow:2}
  .atlas-primary select{font:13px system-ui;height:38px;min-width:0}
  .atlas-actions,.atlas-buttons,.atlas-buttons label,.atlas-export{display:flex;align-items:center;gap:7px;flex-wrap:wrap}
  .atlas-actions button,.atlas-export button{padding:6px 11px;font-size:12px;margin:0}
  .atlas-buttons{margin-left:auto;color:#bed3de;font-size:12px}.atlas-buttons label{gap:4px}
  .atlas-filters{margin:8px 0;color:#bed3de}.atlas-filters summary{font-size:13px;color:#edc991;cursor:pointer;margin:8px 0}
  .atlas-export{margin:8px 0}.atlas-export select{width:auto;font-size:12px}
  .atlas [hidden]{display:none!important}.atlas .map-tools button{padding:0}
  @media(max-width:600px){.atlas-primary label,.atlas-primary label:first-child{flex:1 1 100%}
   .atlas-actions,.atlas-buttons{gap:4px}.atlas-actions button{padding:5px 8px}.atlas .hint{display:none}}
  `;document.head.append(css);
  main.querySelector('.badge').textContent='Рабочий атлас';
  if(custom){
   for(const el of [menu,plugins,prev,next])el.addEventListener(el.tagName==='SELECT'?'change':'click',()=>{
    if(['T03','S01'].includes(menu.value))details.open=true
   });
   if(['T03','S01'].includes(menu.value))details.open=true;
  }else{
   const code=new URLSearchParams(location.search).get('view');
   if(names[code]||variants[code])change(names[code]?menu:plugins,code);
   else if(layer.value==='geography')menu.value='G01'
  }
  main.dataset.interface='shared';
  window.dispatchEvent(new Event('resize'));return true
 }
 function run(){
  if(setup())return;
  const observer=new MutationObserver(()=>{if(setup())observer.disconnect()});
  observer.observe(main,{childList:true,subtree:true})
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',run);else run()
})(__WORLD_ID__,__COMMON_MAPS__);
