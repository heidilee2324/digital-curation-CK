'use strict';
const panel=document.querySelector('#panel'),speech=document.querySelector('#speech'),people=document.querySelector('#people');
const progress=document.querySelector('#progress'),help=document.querySelector('#help'),reset=document.querySelector('#reset');
const lessonBoard=document.querySelector('#lesson-board');
const courseInfoButton=document.querySelector('#course-info-button');
const courseInfo=document.querySelector('#course-info');
function showCourseInfo(){
  stopInput();turning=null;
  const info=curriculum[subject][grade],content=document.querySelector('#course-info-content');
  const title=node('h1',(grade==='1'?'一年級':'二年級')+' '+subjects[subject]+'｜'+lesson.title);
  title.id='course-info-title';
  content.replaceChildren(title,node('h2','學習目標'),node('p',lesson.goal),node('h2','本課學習內容'));
  const list=node('ul');info.content.forEach(text=>list.append(node('li',text)));
  content.append(list,node('h2','理解的觀察重點'),node('p',info.evidence),node('h2','十二年國教課綱對照'),node('p',info.alignment),
    node('p','本課活動依課綱學習重點設計，情境與教材為本展間自編。','note'));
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
// Keep the round label inside every interaction panel, including choices and text input.
function showRoundNumber(){if(roundInProgress)panel.append(node('span','第 '+(round+1)+' 輪／共 '+roundCount+' 輪','round-number'));}
function clean(){panel.replaceChildren();panel.className='';people.replaceChildren();speech.hidden=true;picking=false;options=[];dirty=true;showRoundNumber();}
function entry(){
  textbookViewer.reset();
  roundInProgress=false;
  dialogueHistory.reset();
  stopInput();startPose();clean();reset.hidden=true;record=[];used=new Set();round=0;
  lessonBoard.hidden=true;lessonBoard.replaceChildren();
  courseInfoButton.hidden=true;if(courseInfo.open)courseInfo.close();
  panel.className='board';progress.textContent='第一人稱操作雛形';help.textContent='點選黑板上的年級，查看國語課堂情境。';
  const f=node('form');
  function radio(title,name,values){const g=node('fieldset');g.append(node('legend',title));
    values.forEach(([v,t])=>{const l=node('label'),i=node('input');i.type='radio';i.name=name;i.value=v;i.required=true;l.append(i,node('span',t));g.append(l);});return g;}
  const go=node('button','查看課堂情境');go.type='submit';
  f.append(radio('選擇年級','grade',[['1','一年級'],['2','二年級']]),radio('教學科目','subject',[['chinese',subjects.chinese]]),go);
  f.querySelector('[name="subject"][value="chinese"]').checked=true;
  if(new URLSearchParams(location.search).get('lesson')==='chinese-1'){
    f.querySelector('[name="grade"][value="1"]').checked=true;
    f.querySelector('[name="subject"][value="chinese"]').checked=true;
  }
  panel.append(f);writeOnBoard();
  f.onsubmit=e=>{e.preventDefault();const d=new FormData(f);grade=d.get('grade');subject='chinese';lesson=classroomRoundPlan.select(lessons[subject][grade],subject,grade);briefing();};
}
const priorLearning={
  chinese:['全班剛讀完摺花、送花的故事，現在要把兩件事按先後說出來。','全班剛讀完找畫筆的故事，現在要連起遇到的問題、採取的行動和結果。'],
  english:['同學剛聽過 Hello，也看過揮手示範，現在輪到兩人互相招呼。','學生已聽過 Hello 和 Goodbye，現在要從相遇或離開的情境判斷該說哪一句。'],
  math:['學生剛看過兩張書籤和小紙條，準備用等長的紙條比較長度。','學生會從 0 量鉛筆。你剛把鉛筆移到刻度 2 至 7，請他們判斷長度。']
};
function briefing(){
  textbookViewer.setLesson(lesson);
  courseInfoButton.hidden=false;
  panel.replaceChildren(node('h1',lesson.title),node('p','這堂課要學 · '+lesson.goal),node('p','目前進度 · '+(lesson.prior||priorLearning[subject][grade-1])));
  appendTextbookReference(panel,lesson);
  const bar=node('div','','bar');
  bar.append(button('重選',entry),button('開始教學',()=>{
    lessonBoard.replaceChildren(node('h1',lesson.title),node('p','這堂課要學 · '+lesson.goal),node('p','起始教學進度 · '+(lesson.prior||priorLearning[subject][grade-1])));
    lessonBoard.hidden=false;
    panel.style.removeProperty('--writing');unlock();reset.hidden=false;startRound();
  }));
  panel.append(bar);help.textContent='看完課堂進度，按「開始教學」聽第一位學生發問。';writeOnBoard();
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
const transfers={
  chinese:['如果把紙花換成卡片，還是要先做好才能送嗎？','如果換成橡皮擦不見了，也要說出怎麼找的嗎？'],
  english:['遇到隔壁班的小朋友，我也可以說 Hello 嗎？','中午先離開教室，也可以說 Goodbye 嗎？'],
  math:['兩張書籤都往旁邊移，還是藍的比較長嗎？','鉛筆移到 1 和 6 之間，也是一樣長嗎？']
};
function question(){if(lesson.rounds)return lesson.rounds[round].question;return [lesson.questions[0],lesson.questions[1],lesson.questions[2],transfers[subject][Number(grade)-1],'老師，我可以用自己的話講一次給你聽嗎？'][round];}
function point(i,offset=.30){const [x,y,z]=anchors.heads[i];return [x,y+offset,z];}
function place(elem,pt){const p=project(pt);elem.style.visibility=p.visible && p.x>0 && p.x<innerWidth && p.y>42 && p.y<innerHeight?'visible':'hidden';
  elem.style.left=p.x+'px';elem.style.top=p.y+'px';}
projectionChanged=()=>{writeOnBoard();writeOnBoard(lessonBoard);if(!speech.hidden)place(speech,point(active));for(const [i,b] of options)place(b,point(i));};
function say(text){dialogueHistory.add('student',names[active],text,round);speech.replaceChildren(node('strong',names[active]),document.createTextNode(text));speech.hidden=false;face(point(active,.05));dirty=true;}
function instruction(){help.textContent=stick.hidden?'按住滑鼠可察看黑板':'左下搖桿移動 · 滑動畫面轉頭 · 輕點互動';}
function startRound(){roundInProgress=true;dialogueHistory.begin(lesson.title);extra=false;clean();instruction();progress.textContent=(grade==='1'?'一年級':'二年級')+' '+subjects[subject]+'　'+(round+1)+' / '+roundCount;
  stopInput();turning=null;opening=null;
  if(lesson.rounds){showAuthoredRound();return;}
  panel.className='round-intro';
  const focus=[
    '先讀懂情境，確認學生目前學到哪裡，再聽他的疑問。',
    '點選一位學生，聽他說明哪一步不確定，再選擇適合的引導。',
    '請另一位學生說出觀察，協助他連結操作和想法。',
    '帶學生比較新的情境，確認他能否運用剛才的理解。',
    '請學生用自己的話說明，確認他能說出關鍵步驟。'
  ];
  panel.append(node('h1',stages[round]+' · '+lesson.title),node('p',lesson.material),
    node('h2','這堂課要學'),node('p',lesson.goal),
    node('h2',round===0?'目前教學進度':'本輪重點'),
    node('p',round===0?priorLearning[subject][grade-1]:focus[lesson.roundSourceIndices[round]]),
    button('選一句說明',choices,'primary'));
  dialogueHistory.addContext(round,panel);
  help.textContent='先選擇你要對學生說的話，點選後學生才會提問。';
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
  const thought=lesson.rounds?lesson.rounds[round].extra:lesson.replies[(round+1)%3];record[round].followup={student:names[i],text:thought};say(thought);panel.append(button(round===roundCount-1?'查看三輪回顧':'進入下一輪',advance,'primary'));}
let down=null;
canvas.addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY];});
canvas.addEventListener('pointerup',e=>{if(!picking||!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>8)return;
  const hit=options.map(([i])=>{const p=project(point(i,0));return [i,p.visible?Math.hypot(p.x-e.clientX,p.y-e.clientY):Infinity];}).sort((a,b)=>a[1]-b[1])[0];
  if(hit&&hit[1]<40)selectStudent(hit[0]);});
function ask(i){clean();active=i;used.add(i);say(question());
  instruction();
  panel.append(node('h2','回應學生的追問'));
  const bar=node('div','','bar');bar.append(button('選一句說明',choices,'primary'));panel.append(bar);}
function lines(){if(lesson.rounds)return opening===null?(round===0?lesson.openings:[lesson.rounds[round].opening]):lesson.rounds[round].options.map(o=>o.teacher);
  if(opening===null)return lesson.methods;
  if(round===roundCount-1)return ['你會怎麼跟同學說？先說第一步。','可以用剛才的例子說一次嗎？','你想提醒同學，哪一步最容易弄錯？'];
  if(round===3)return ['試試你剛才說的新例子，哪裡一樣？','如果換個情境，你會先看什麼？','把兩個例子放在一起，你發現了什麼？'];
  return lesson.prompts.map((p,i)=>i===0&&round===1?'你是從哪一步開始不確定的？我們一起看看。':p);}
function choices(){panel.replaceChildren(node('h2','你想怎麼向學生說明？'));
  showRoundNumber();
  const group=node('div','','answers');lines().forEach((line,i)=>group.append(button(line,()=>reply(line,i,'文字'))));panel.append(group);}
function reply(line,index,mode){
  dialogueHistory.add('teacher','你（教師）',line,round);
  if(opening===null){opening={line,mode};beginStudentInteraction();return;}
  if(lesson.rounds){authoredReply(line,index,mode);return;}
  clean();const answer=lesson.replies[index];
  record[round]={id:active,student:names[active],opening,question:question(),line,answer,mode,tip:reflections[index]};
  say(answer);panel.append(node('h2','聽聽'+names[active]+'的回應'));
  if(round===roundCount-1)panel.append(button('再點一位學生',()=>pick(true)));
  panel.append(button(round===roundCount-1?'查看三輪回顧':'進入下一輪',advance,'primary'));
}
function advance(){if(++round<roundCount){startRound();return;}roundInProgress=false;clean();progress.textContent='三輪完成';panel.append(node('h1','你的三輪教學回顧'));
  record.forEach((r,i)=>{const d=node('details');d.open=i===0;d.append(node('summary','第 '+(i+1)+' 輪 · '+stages[i]+' · '+r.student),
  node('p','你先說：「'+r.opening.line+'」'),node('p',r.student+'問：「'+r.question+'」'),node('p','你回應：「'+r.line+'」'),node('p',r.student+'說：「'+r.answer+'」'),node('p','回顧提示 · '+r.tip,'note'));
  if(r.support)d.append(node('p','你補充：「'+r.support.line+'」'),node('p',r.student+'接著說：「'+r.support.answer+'」'));
  if(r.unresolved)d.append(node('p','這一輪仍有待確認的理解。','note'));
  if(r.followup)d.append(node('p',r.followup.student+'補充：「'+r.followup.text+'」'));panel.append(d);});panel.append(button('重新體驗',entry,'primary'));}

// Authored rounds are optional: the remaining five lessons retain their existing flow.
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


