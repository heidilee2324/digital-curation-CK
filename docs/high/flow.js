'use strict';
const panel=document.querySelector('#panel'),speech=document.querySelector('#speech'),people=document.querySelector('#people');
const progress=document.querySelector('#progress'),help=document.querySelector('#help'),reset=document.querySelector('#reset');
const lessonBoard=document.querySelector('#lesson-board');
const courseInfoButton=document.querySelector('#course-info-button');
const courseInfo=document.querySelector('#course-info');
function showCourseInfo(){
  stopInput();turning=null;
  const info=lesson,content=document.querySelector('#course-info-content');
  const title=node('h1',gradeNames[grade]+' '+subjects[subject]+'｜'+lesson.title);
  title.id='course-info-title';
  content.replaceChildren(title,node('h2','學習目標'),node('p',lesson.goal),node('h2','本課學習內容'));
  const list=node('ul');info.content.forEach(text=>list.append(node('li',text)));
  content.append(list,node('h2','理解的觀察重點'),node('p',info.evidence),node('h2','十二年國教課綱對照'),node('p',info.alignment),
    node('p','本課為第三學習階段的預寫數學演示，教師選項與學生回話依本專案腳本呈現。','note'));

  curriculumSources[subject].forEach(([label,url])=>{
    const p=node('p'),a=node('a',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';p.append(a);content.append(p);
  });
  appendTextbookReference(content,lesson,true);
  courseInfo.showModal();
}
courseInfoButton.onclick=showCourseInfo;
document.querySelector('#close-course-info').onclick=()=>courseInfo.close();
const names=['小禾','安安','小晴','阿哲','小葵','小宇','小米','小樂'];
const roundCount=classroomRoundPlan.count,stages=classroomRoundPlan.stages;
let lesson,grade,subject,round,active,extra,record=[],used=new Set(),options=[],picking=false;
let opening=null,roundInProgress=false;
function node(tag,text,cls){const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n;}
function button(text,action,cls){const b=node('button',text,cls);b.type='button';b.onclick=action;return b;}
function showRoundNumber(){if(roundInProgress)panel.append(node('span','第 '+(round+1)+' 輪／共 '+roundCount+' 輪','round-number'));}
function clean(){panel.replaceChildren();panel.className='';people.replaceChildren();speech.hidden=true;picking=false;options=[];dirty=true;showRoundNumber();}
function entry(){
  textbookViewer.reset();
  roundInProgress=false;
  dialogueHistory.reset();
  stopInput();startPose();clean();reset.hidden=true;record=[];used=new Set();round=0;
  lessonBoard.hidden=true;lessonBoard.replaceChildren();
  courseInfoButton.hidden=true;if(courseInfo.open)courseInfo.close();
  panel.className='board';progress.textContent='五、六年級數學';help.textContent='點選黑板上的年級，查看數學課堂情境。';
  const f=node('form');
  function radio(title,name,values){const g=node('fieldset');g.append(node('legend',title));
    values.forEach(([v,t])=>{const l=node('label'),i=node('input');i.type='radio';i.name=name;i.value=v;i.required=true;i.checked=name==='subject'&&v==='math';l.append(i,node('span',t));g.append(l);});return g;}
  const go=node('button','查看課堂情境');go.type='submit';
  f.append(radio('選擇年級','grade',Object.entries(gradeNames)),radio('教學科目','subject',[['math',subjects.math]]),go);
  panel.append(f);writeOnBoard();
  f.onsubmit=e=>{e.preventDefault();const d=new FormData(f);grade=d.get('grade');subject='math';lesson=classroomRoundPlan.select(lessons[subject][grade],subject,grade);briefing();};
}
function briefing(){
  textbookViewer.setLesson(lesson);
  courseInfoButton.hidden=false;
  panel.replaceChildren(node('h1',lesson.title),node('p','這堂課要學 · '+lesson.goal),node('p','目前進度 · '+lesson.prior));
  appendTextbookReference(panel,lesson);
  const bar=node('div','','bar');
  bar.append(button('重選',entry),button('開始教學',()=>{
    lessonBoard.replaceChildren(node('h1',lesson.title),node('p','這堂課要學 · '+lesson.goal),node('p','起始教學進度 · '+lesson.prior));
    lessonBoard.hidden=false;
    panel.style.removeProperty('--writing');unlock();reset.hidden=false;startRound();
  }));
  panel.append(bar);help.textContent='看完課堂進度，按「開始教學」先選擇你要怎麼說明。';writeOnBoard();
}
// Project the text and its native controls onto the vertical plane of the GLB board.
function writeOnBoard(target=panel){
  if(!target.classList.contains('board')||target.hidden)return;
  if(!courseInfoButton.hidden)appendTextbookReference(target,lesson);
  const [cx,cy]=anchors.R1_board,z=-.39,w=target.offsetWidth,h=target.offsetHeight;
  const [right,up,forward]=basis(),screenScale=innerHeight*focal/2;
  const delta=[cx-pose.x,cy-pose.y,z-pose.z],dot=(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0);
  const depth=dot(delta,forward);
  target.style.visibility=depth>.15?'visible':'hidden';
  if(depth<=.15)return;
  const [ox,oy]=frameOrigin();
  const fit=Math.min(3.8/w,1.17/h);
  const unit=target===panel?Math.min(fit,innerWidth*.83*depth/(screenScale*w)):fit;
  function column(v){
    const d=dot(v,forward);
    return [ox*d+screenScale*dot(v,right),oy*d-screenScale*dot(v,up),0,d];
  }
  const origin=[delta[0]+w*unit/2,delta[1]+h*unit/2,delta[2]];
  target.style.setProperty('--writing','matrix3d('+[...column([-unit,0,0]),...column([0,-unit,0]),0,0,1,0,...column(origin)].join(',')+')');
}
function question(){return lesson.rounds[round].question;}
function point(i,offset=.30){const [x,y,z]=anchors.heads[i];return [x,y+offset,z];}
function place(elem,pt){const p=project(pt);elem.style.visibility=p.visible && p.x>0 && p.x<innerWidth && p.y>42 && p.y<innerHeight?'visible':'hidden';
  elem.style.left=p.x+'px';elem.style.top=p.y+'px';}
projectionChanged=()=>{writeOnBoard();writeOnBoard(lessonBoard);if(!speech.hidden)place(speech,point(active));for(const [i,b] of options)place(b,point(i));};
function say(text){dialogueHistory.add('student',names[active],text,round);speech.replaceChildren(node('strong',names[active]),document.createTextNode(text));speech.hidden=false;face(point(active,.05));dirty=true;}
function instruction(){help.textContent=stick.hidden?'按住滑鼠可察看黑板':'左下搖桿移動 · 滑動畫面轉頭 · 輕點互動';}
function startRound(){roundInProgress=true;dialogueHistory.begin(lesson.title);extra=false;clean();instruction();progress.textContent=gradeNames[grade]+' '+subjects[subject]+'　'+(round+1)+' / '+roundCount;
  stopInput();turning=null;opening=null;
  showAuthoredRound();
}

function beginStudentInteraction(){
  if(round===1||round===2){pick(false);return;}
  const next=names.findIndex((_,i)=>!used.has(i));ask(next);
}
function pick(more){clean();picking=true;extra=more;
  panel.append(node('h2',more?'聽聽另一位同學的想法':'點一位學生，請他發問'),node('p','點選學生或他頭上的名字。','note'));
  const candidates=names.map((_,i)=>i).filter(i=>more?i!==record[round].id:!used.has(i));
  face([0,1.2,-6.6]);
  for(const i of candidates){const b=button(names[i],()=>selectStudent(i),'seat');people.append(b);options.push([i,b]);}
  if(more)panel.append(button('繼續',advance));dirty=true;
}
function selectStudent(i){if(!picking)return;if(!extra){ask(i);return;}active=i;clean();
  const thought=lesson.rounds[round].extra;record[round].followup={student:names[i],text:thought};say(thought);panel.append(button(round===roundCount-1?'查看三輪回顧':'進入下一輪',advance,'primary'));}
let down=null;
canvas.addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY];});
canvas.addEventListener('pointerup',e=>{if(!picking||!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>8)return;
  const hit=options.map(([i])=>{const p=project(point(i,0));return [i,p.visible?Math.hypot(p.x-e.clientX,p.y-e.clientY):Infinity];}).sort((a,b)=>a[1]-b[1])[0];
  if(hit&&hit[1]<40)selectStudent(hit[0]);});
function ask(i){clean();active=i;used.add(i);say(question());
  instruction();
  panel.append(node('h2','回應學生的追問'));
  const bar=node('div','','bar');bar.append(button('選一句說明',choices,'primary'));panel.append(bar);}
function lines(){
  const exchange=lesson.rounds[round];
  return opening===null?(exchange.openings||(round===0?lesson.openings:[exchange.opening])):exchange.options.map(option=>option.teacher);
}
function choices(){panel.replaceChildren(node('h2','你想怎麼向學生說明？'));showRoundNumber();
  const group=node('div','','answers');lines().forEach((line,i)=>group.append(button(line,()=>reply(line,i,'文字'))));panel.append(group);}
function reply(line,index,mode){
  dialogueHistory.add('teacher','你（教師）',line,round);
  if(opening===null){opening={line,mode};beginStudentInteraction();return;}
  authoredReply(line,index,mode);
}

function advance(){if(++round<roundCount){startRound();return;}roundInProgress=false;clean();progress.textContent='三輪完成';panel.append(node('h1','你的三輪教學回顧'));
  record.forEach((r,i)=>{const d=node('details');d.open=i===0;d.append(node('summary','第 '+(i+1)+' 輪 · '+stages[i]+' · '+r.student),
  node('p','你先說：「'+r.opening.line+'」'),node('p',r.student+'問：「'+r.question+'」'),node('p','你回應：「'+r.line+'」'),node('p',r.student+'說：「'+r.answer+'」'),node('p','回顧提示 · '+r.tip,'note'));
  if(r.support)d.append(node('p','你補充：「'+r.support.line+'」'),node('p',r.student+'接著說：「'+r.support.answer+'」'));
  if(r.unresolved)d.append(node('p','本輪仍有待確認的理解。','note'));
  if(r.followup)d.append(node('p',r.followup.student+'補充：「'+r.followup.text+'」'));panel.append(d);});panel.append(button('重新體驗',entry,'primary'));}
function showAuthoredRound(){
  const exchange=lesson.rounds[round];
  lessonBoard.replaceChildren(node('h1',lesson.title),node('p','這堂課要學 · '+lesson.goal),node('p','起始進度 · '+lesson.prior));
  const cards=node('div','','dialogue-cards');
  exchange.cards.forEach(text=>cards.append(node('p',text)));
  lessonBoard.append(cards);writeOnBoard(lessonBoard);
  panel.className='round-intro authored-intro';
  panel.append(node('h1',stages[round]+' · '+exchange.title));
  if(round===0)panel.append(node('h2','前情提要'),node('p',lesson.preface),node('h2','教室狀態'),node('p',lesson.classroom));
  panel.append(node('h2','眼前的情況'),node('p',exchange.observation));
  const bar=node('div','','bar');bar.append(button('選一句說明',choices,'primary'));panel.append(bar);
  dialogueHistory.addContext(round,panel);
  help.textContent='先讀情境，再點選你要對學生說的話。學生接著會提出問題。';
}
function authoredReply(line,index,mode){
  const exchange=lesson.rounds[round],branch=exchange.options[index];
  record[round]={id:active,student:names[active],opening,question:question(),line,mode,
    answer:branch.answer,
    tip:branch.tip,
    unresolved:branch.needsSupport};
  showAuthoredReply();
}
function showAuthoredReply(){
  clean();const entry=record[round],exchange=lesson.rounds[round];say(entry.support?.answer||entry.answer);
  panel.append(node('h2','聽聽'+names[active]+'的回應'));
  if(entry.support)panel.append(node('p','你補充的說明 · '+entry.support.line));
  if(entry.unresolved&&!entry.support){
    panel.append(button('再給一個提示',()=>{
      dialogueHistory.add('teacher','你（教師）・補充提示',exchange.repair.teacher,round);
      entry.support={line:exchange.repair.teacher,answer:exchange.repair.answer};
      entry.unresolved=false;showAuthoredReply();
    }));
  }
  if(round===roundCount-1)panel.append(button('再點一位學生',()=>pick(true)));
  const next=round===roundCount-1?'查看三輪回顧':'進入下一輪';
  panel.append(button(entry.unresolved?'記下待確認之處，'+next:next,advance,'primary'));
}
reset.onclick=entry;if(drawScene)entry();


