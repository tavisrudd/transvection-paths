'use strict';
// Each Reader pane owns its model, controls and current selection.
function createPlateControls($,element){
  const presets=[
    {id:'r2-13',label:'(1,3) rank 2',weights:[1,3],edges:[[0,1,0]],coords:[[75,58],[265,58]],pair:[0,1],k:4},
    {id:'r2-22',label:'(2,2) rank 2',weights:[2,2],edges:[[0,1,0]],coords:[[75,58],[265,58]],pair:[0,1],k:4},
    {id:'chord4',label:'4-vertex chain + chord',weights:[1,2,1,1],edges:[[0,1,0],[1,2,0],[2,3,0],[0,2,1]],coords:[[42,86],[120,26],[198,86],[298,86]],pair:[0,2],k:4},
    {id:'chain4',label:'4-vertex chain',weights:[1,1,1,1],edges:[[0,1,0],[1,2,0],[2,3,0]],coords:[[42,58],[127,58],[213,58],[298,58]],pair:[0,3],k:4}
  ];
  const scenes={
    paths:
      '<div id="presets" class="tp-presets" role="group" aria-label="Example graphs"></div>' +
      '<div id="weights" class="tp-weights" role="group" aria-label="Vertex weights"></div>' +
      '<div class="figure-controls">' +
      '<label for="precision">Precision <i>k</i> = <output id="kout">4</output></label>' +
      '<input id="precision" type="range" min="1" max="6" value="4" aria-label="Precision k">' +
      '</div>' +
      '<svg id="graph" class="tp-svg" viewBox="0 0 340 120" role="img"></svg>' +
      '<table class="tp-grid" aria-label="Shortest-path costs and free-digit grid">' +
      '<thead><tr id="gridHead"><th>Pair</th><th><i>d</i><sub><i>ij</i></sub></th><th>1</th><th>2</th><th>3</th><th>4</th><th>5</th><th>6</th></tr></thead>' +
      '<tbody id="gridBody"></tbody></table>' +
      '<div id="stats" class="tp-stats"></div>' +
      '<p id="result" class="figure-result" role="status"></p>',
    commutator:
      '<div id="cweights" class="tp-weights" role="group" aria-label="Path and chord weights"></div>' +
      '<svg id="cgraph" class="tp-svg" viewBox="0 -14 340 139" role="img"></svg>' +
      '<table class="tp-terms" aria-label="Multilinear commutator terms">' +
      '<thead><tr><th>Term</th><th>Walk</th><th>Cost</th><th>Contribution</th></tr></thead>' +
      '<tbody id="cterms"></tbody></table>' +
      '<p id="result" class="figure-result" role="status"></p>'
  };

  let current;
  function shortestPaths(n,weights,edges){
    const adj=Array.from({length:n},()=>[]);
    for(const [u,v,t] of edges){adj[u].push([v,t]);adj[v].push([u,t]);}
    const dist=[],prev=[];
    for(let s=0;s<n;s++){
      const d=Array(n).fill(Infinity),p=Array(n).fill(-1),vis=Array(n).fill(false);
      d[s]=weights[s];
      for(let step=0;step<n;step++){
        let u=-1;
        for(let i=0;i<n;i++)if(!vis[i]&&(u<0||d[i]<d[u]))u=i;
        if(u<0||d[u]===Infinity)break;
        vis[u]=true;
        for(const [v,t] of adj[u]){
          const cand=d[u]+t+weights[v];
          if(cand<d[v]){d[v]=cand;p[v]=u;}
        }
      }
      dist.push(d);prev.push(p);
    }
    return {dist,prev};
  }
  function pathEdges(prev,s,t){
    const set=new Set();
    if(s===t)return set;
    let cur=t;
    while(cur!==s&&prev[s][cur]>=0){
      const p=prev[s][cur];
      set.add(Math.min(p,cur)+'-'+Math.max(p,cur));
      cur=p;
    }
    return set;
  }
  function pathNodes(prev,s,t){
    const nodes=[t];
    let cur=t;
    while(cur!==s&&prev[s][cur]>=0){cur=prev[s][cur];nodes.push(cur);}
    return nodes.reverse();
  }

  function show(scene){
    if(!scene||!scenes[scene]){current=null;return;}
    const model=$('model');
    const plateNode=model.firstElementChild&&model.firstElementChild.tagName==='A'?model.firstElementChild:null;
    const plateTitle=$('figtitle')?$('figtitle').textContent:'';
    const plateKind=$('kind')?$('kind').textContent:'';
    const box=element('div','','figure-body tpaths');
    box.innerHTML=scenes[scene];
    let showingPlate=false;

    function renderMode(){
      if(showingPlate&&plateNode){
        model.replaceChildren(plateNode);
        if($('figtitle'))$('figtitle').textContent=plateTitle;
        if($('kind'))$('kind').textContent=plateKind;
      }else{
        model.replaceChildren(box);
        if($('figtitle'))$('figtitle').textContent='Interactive figure';
        if($('kind'))$('kind').textContent='';
      }
      const toggle=$('choices')?.querySelector('button[data-plate-toggle]');
      if(toggle)toggle.textContent=showingPlate?'Use the interactive figure':'Show the printed plate';
    }

    if(plateNode&&$('choices')){
      const toggle=element('button','Show the printed plate');
      toggle.type='button';
      toggle.dataset.plateToggle='1';
      toggle.onclick=()=>{showingPlate=!showingPlate;renderMode();};
      $('choices').append(toggle);
    }
    renderMode();
    $('caption').textContent=scene==='paths'
      ? 'Free digits occur in layer \\(h\\) once \\(h\\ge d_{ij}\\); the vertical rule marks precision \\(p^k\\).'
      : 'Modulo \\(p^{d_{02}+1}\\), only the two monotone walks survive, giving \\(E_{02}+E_{20}\\) at depth \\(d_{02}\\).';

    const el=id=>box.querySelector('#'+id);
    const result=el('result');

    if(scene==='paths'){
      let presetIdx=0,weights=[...presets[0].weights],k=presets[0].k,pair=[...presets[0].pair];
      const presetBtns=presets.map((pr,idx)=>{
        const b=element('button',pr.label);
        b.type='button';
        b.dataset.preset=pr.id;
        b.onclick=()=>{
          presetIdx=idx;
          weights=[...pr.weights];
          pair=[...pr.pair];
          k=pr.k;
          el('precision').value=String(k);
          buildSteppers();
          buildRows();
          draw();
        };
        el('presets').append(b);
        return b;
      });
      function buildSteppers(){
        const wrap=el('weights');
        wrap.replaceChildren();
        weights.forEach((w,i)=>{
          const g=element('span','','tp-stepper');
          const dec=element('button','−');
          dec.type='button';dec.setAttribute('aria-label','Decrease weight s'+(i+1));
          const lbl=element('span','s');lbl.append(element('sub',String(i+1)),'=');
          const out=element('output',String(w));out.dataset.w=String(i);
          const inc=element('button','+');
          inc.type='button';inc.setAttribute('aria-label','Increase weight s'+(i+1));
          dec.onclick=()=>{if(weights[i]>1){weights[i]--;draw();}};
          inc.onclick=()=>{if(weights[i]<4){weights[i]++;draw();}};
          g.append(lbl,dec,out,inc);
          wrap.append(g);
        });
      }
      // The rows stay in place while the numbers change, so that the keyboard focus is kept.
      let rows=[];
      function buildRows(){
        const tbody=el('gridBody'),n=weights.length;
        tbody.replaceChildren();
        rows=[];
        for(let i=0;i<n;i++)for(let j=i;j<n;j++){
          const tr=element('tr','');
          tr.onclick=()=>{pair=[i,j];draw();};
          const tdPair=element('td','');
          const pbtn=element('button',(i+1)+','+(j+1),'tp-pair-btn');
          pbtn.type='button';
          tdPair.append(pbtn);
          const tdCost=element('td','');
          tr.append(tdPair,tdCost);
          const cells=[];
          for(let h=1;h<=6;h++){
            const td=element('td',''),dot=element('span','','tp-dot');
            td.append(dot);
            tr.append(td);
            cells.push([td,dot]);
          }
          tbody.append(tr);
          rows.push({i,j,tr,pbtn,tdCost,cells});
        }
      }
      el('precision').oninput=()=>{k=Number(el('precision').value);draw();};

      function draw(){
        const pr=presets[presetIdx],n=weights.length;
        presetBtns.forEach((b,idx)=>b.setAttribute('aria-pressed',String(idx===presetIdx)));
        el('kout').textContent=String(k);
        el('weights').querySelectorAll('output').forEach((o,i)=>{o.textContent=String(weights[i]);});
        const {dist,prev}=shortestPaths(n,weights,pr.edges);
        const [pi,pj]=pair;
        const activeEdges=pathEdges(prev,pi,pj);
        const activeNodes=new Set(pathNodes(prev,pi,pj));

        // Draw SVG graph
        const edgeMarkup=pr.edges.map(([u,v,t])=>{
          const [x1,y1]=pr.coords[u],[x2,y2]=pr.coords[v];
          const key=Math.min(u,v)+'-'+Math.max(u,v);
          const act=activeEdges.has(key);
          const isChord=u===0&&v===2;
          const mx=(x1+x2)/2,my=(y1+y2)/2+(isChord?14:-10);
          return '<line class="tp-edge'+(isChord?' tp-chord':'')+(act?' tp-active':'')+'" x1="'+x1+'" y1="'+y1+'" x2="'+x2+'" y2="'+y2+'"/>' +
            '<text class="tp-edge-label'+(act?' tp-active':'')+'" x="'+mx+'" y="'+my+'">'+t+'</text>';
        }).join('');
        const nodeMarkup=pr.coords.map(([x,y],i)=>{
          const act=activeNodes.has(i);
          return '<g class="tp-node'+(act?' tp-active':'')+'"><circle cx="'+x+'" cy="'+y+'" r="15"/>' +
            '<text x="'+x+'" y="'+(y+5)+'">'+weights[i]+'</text>' +
            '<text x="'+x+'" y="'+(y+30)+'" class="tp-edge-label">v'+(i+1)+'</text></g>';
        }).join('');
        el('graph').innerHTML=edgeMarkup+nodeMarkup;
        const route=pathNodes(prev,pi,pj).map(i=>'v'+(i+1)).join(' → ');
        el('graph').setAttribute('aria-label','Graph with shortest path '+route+' of cost '+dist[pi][pj]+'.');

        // Header cutoff mark
        const ths=el('gridHead').querySelectorAll('th');
        ths.forEach((th,idx)=>{th.classList.toggle('tp-cutoff',k>1&&idx===k);});

        // Table rows and exact counts
        let indexLog=0,maxLevel=0,freeModK=0;
        for(const {i,j,tr,pbtn,tdCost,cells} of rows){
          const d=dist[i][j];
          if(d>maxLevel)maxLevel=d;
          indexLog+=Math.min(k,d)-1;
          const selected=i===pi&&j===pj;
          tr.setAttribute('aria-selected',String(selected));
          pbtn.setAttribute('aria-pressed',String(selected));
          pbtn.setAttribute('aria-label','Select pair '+(i+1)+','+(j+1)+' with cost '+d);
          tdCost.textContent=String(d);
          cells.forEach(([td,dot],idx)=>{
            const h=idx+1,free=h>=d;
            td.className=k>1&&h===k-1?'tp-cutoff':'';
            if(free&&h<k)freeModK++;
            dot.className='tp-dot '+(free?'tp-free':'tp-hole');
            dot.title='Layer '+h+': '+(free?'free digit':'missing');
          });
        }
        el('stats').innerHTML=
          '<span>Selected ('+(pi+1)+','+(pj+1)+'): <strong>'+route+'</strong> (cost <strong>'+dist[pi][pj]+'</strong>)</span>' +
          '<span>log<sub>p</sub>[Γ<sub>1</sub> : HΓ<sub>'+k+'</sub>] = <strong class="figure-cool">'+indexLog+'</strong></span>' +
          '<span>Least full level: <strong class="figure-warm">'+maxLevel+'</strong></span>';
        const isRank2Pair=n===2&&pr.edges[0][2]===0&&((weights[0]===1&&weights[1]===3)||(weights[0]===3&&weights[1]===1)||(weights[0]===2&&weights[1]===2));
        if(isRank2Pair){
          const mod2=(weights[0]===1||weights[1]===1)?'nontrivial mod p² (1 free digit in layer 1)':'trivial mod p² (0 free digits in layer 1)';
          result.textContent='Weights ('+weights[0]+','+weights[1]+'): level 4, index p⁵ in Γ₁, and '+mod2+'. Compare (1,3) with (2,2).';
        }else{
          result.innerHTML=freeModK+' free digit'+(freeModK===1?'':'s')+' visible modulo <i>p</i>'+(k>1?'<sup>'+k+'</sup>':'')+'. The group <i>H</i> contains Γ<sub>'+maxLevel+'</sub>.';
        }
      }
      buildSteppers();
      buildRows();
      draw();
      current={
        save:()=>({scene,presetIdx,weights:[...weights],k,pair:[...pair],showingPlate}),
        restore:s=>{
          presetIdx=s.presetIdx;weights=[...s.weights];k=s.k;pair=[...s.pair];
          showingPlate=Boolean(s.showingPlate);
          el('precision').value=String(k);
          buildSteppers();buildRows();draw();renderMode();
        }
      };
    }else{
      let s=[1,1,1],chord=1;
      function buildControls(){
        const wrap=el('cweights');
        wrap.replaceChildren();
        for(let i=0;i<3;i++){
          const g=element('span','','tp-stepper');
          const lbl=element('span','s');lbl.append(element('sub',String(i)),'=');
          const dec=element('button','−');dec.type='button';dec.setAttribute('aria-label','Decrease s'+i);
          const out=element('output',String(s[i]));out.dataset.s=String(i);
          const inc=element('button','+');inc.type='button';inc.setAttribute('aria-label','Increase s'+i);
          dec.onclick=()=>{if(s[i]>1){s[i]--;if(chord<s[1])chord=s[1];draw();}};
          inc.onclick=()=>{if(s[i]<4){s[i]++;if(chord<s[1])chord=s[1];draw();}};
          g.append(lbl,dec,out,inc);
          wrap.append(g);
        }
        const g=element('span','','tp-stepper');
        const lbl=element('span','t');lbl.append(element('sub','02'),'=');
        const dec=element('button','−');dec.type='button';dec.setAttribute('aria-label','Decrease chord weight t02');
        const out=element('output',String(chord));out.id='chordOut';
        const inc=element('button','+');inc.type='button';inc.setAttribute('aria-label','Increase chord weight t02');
        dec.onclick=()=>{if(chord>s[1]){chord--;draw();}};
        inc.onclick=()=>{if(chord<s[1]+3){chord++;draw();}};
        g.append(lbl,dec,out,inc);
        wrap.append(g);
      }
      function draw(){
        if(chord<s[1])chord=s[1];
        el('cweights').querySelectorAll('output[data-s]').forEach((o,i)=>{o.textContent=String(s[i]);});
        el('chordOut').textContent=String(chord);
        const d02=s[0]+s[1]+s[2];
        const chordCost=d02+chord;
        const coords=[[55,95],[170,25],[285,95]];
        el('cgraph').innerHTML=
          '<line class="tp-edge tp-active" x1="55" y1="95" x2="170" y2="25"/>' +
          '<line class="tp-edge tp-active" x1="170" y1="25" x2="285" y2="95"/>' +
          '<line class="tp-edge tp-chord" x1="55" y1="95" x2="285" y2="95"/>' +
          '<text class="tp-edge-label tp-active" x="103" y="52">0</text>' +
          '<text class="tp-edge-label tp-active" x="237" y="52">0</text>' +
          '<text class="tp-edge-label" x="170" y="114">chord t₀₂ = '+chord+' (≥ s₁ = '+s[1]+')</text>' +
          coords.map(([x,y],i)=>'<g class="tp-node tp-active"><circle cx="'+x+'" cy="'+y+'" r="15"/>' +
            '<text x="'+x+'" y="'+(y+5)+'">'+s[i]+'</text>' +
            '<text x="'+x+'" y="'+(i===1?y-20:y+28)+'" class="tp-edge-label">v'+i+'</text></g>').join('');
        el('cgraph').setAttribute('aria-label','Three-vertex path v0-v1-v2 with weights '+s.join(', ')+' and chord weight '+chord+'.');
        const terms=[
          {word:'+X₀X₁X₂',walk:'0 → 1 → 2',cost:d02,survives:true,out:'+E₀₂'},
          {word:'−X₁X₀X₂',walk:'1 → 0 → 2 (chord)',cost:chordCost,survives:false,out:'killed (+'+chord+')'},
          {word:'−X₂X₀X₁',walk:'2 → 0 → 1 (chord)',cost:chordCost,survives:false,out:'killed (+'+chord+')'},
          {word:'+X₂X₁X₀',walk:'2 → 1 → 0',cost:d02,survives:true,out:'+E₂₀'}
        ];
        el('cterms').innerHTML=terms.map(t=>
          '<tr class="'+(t.survives?'tp-survives':'tp-struck')+'">' +
          '<td class="tp-word">'+t.word+'</td><td>'+t.walk+'</td><td>'+t.cost+'</td>' +
          '<td class="'+(t.survives?'figure-cool':'figure-warm')+'">'+t.out+'</td></tr>'
        ).join('');
        result.innerHTML='Surviving layer depth d₀₂ = '+d02+': +E₀₂ + E₂₀ survives modulo <i>p</i><sup>'+(d02+1)+'</sup>; both chord words have cost '+chordCost+' > '+d02+'.';
      }
      buildControls();
      draw();
      current={
        save:()=>({scene,s:[...s],chord,showingPlate}),
        restore:st=>{s=[...st.s];chord=st.chord;showingPlate=Boolean(st.showingPlate);draw();renderMode();}
      };
    }
  }
  return {show,save:()=>current?.save(),restore(scene,s){if(s&&s.scene===scene)current?.restore(s);}};
}
