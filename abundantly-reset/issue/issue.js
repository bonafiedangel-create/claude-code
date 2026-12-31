/* Countdown, reading progress, scroll reveals and header sparkles for the Annual Reset issue page. */
document.addEventListener('DOMContentLoaded',function(){
var b=document.body,hero=document.querySelector('.ar-hero');if(!hero)return;
var calm=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
var clock=document.getElementById('ar-clock');
function pad(n){return(n<10?'0':'')+n}
function tick(){var n=new Date(),m=n.getMonth(),d=n.getDate();
if(m===11){var y=n.getFullYear()+1,s=Math.max(0,Math.floor((new Date(y,0,1)-n)/1000)),dd=Math.floor(s/86400);
clock.innerHTML=dd>0?'<b>'+dd+(dd===1?' day':' days')+'</b> until '+y:y+' arrives in <b>'+pad(Math.floor(s/3600))+':'+pad(Math.floor(s%3600/60))+':'+pad(s%60)+'</b>';}
else if(m===0&&d<=7){clock.innerHTML='<b>Happy New Year,</b> Abundant';}
else{clock.textContent='A calm beginning for '+n.getFullYear();}}
if(clock){tick();setInterval(tick,1000);}
var bar=document.createElement('div');bar.className='ar-bar';bar.setAttribute('aria-hidden','true');b.appendChild(bar);
function prog(){var h=document.documentElement,t=h.scrollHeight-innerHeight;bar.style.transform='scaleX('+(t>0?Math.min(1,scrollY/t):0)+')';}
addEventListener('scroll',prog,{passive:true});prog();
if(!calm&&'IntersectionObserver' in window){
var els=document.querySelectorAll('.entry-content h2,.entry-content h3,.entry-content figure.wp-block-image,.entry-content .wp-block-group.has-border-color,.entry-content .ar-say');
var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('ar-in');io.unobserve(e.target);}});},{rootMargin:'0px 0px -8% 0px'});
b.classList.add('ar-js');
els.forEach(function(el){if(el.getBoundingClientRect().top>innerHeight){el.classList.add('ar-rv');io.observe(el);}});
}
var cv=hero.querySelector('.ar-spark');if(!cv||calm||!cv.getContext)return;
var cx=cv.getContext('2d'),W=0,H=0,P=[],on=true,last=0;
function size(){var r=Math.min(2,devicePixelRatio||1);W=hero.clientWidth;H=hero.clientHeight;cv.width=W*r;cv.height=H*r;cx.setTransform(r,0,0,r,0,0);}
function mk(){return{x:Math.random()*W,y:Math.random()*H,r:.5+Math.random()*1.5,v:.08+Math.random()*.28,p:Math.random()*6.28,s:.6+Math.random()*1.6};}
size();for(var i=0;i<(W<760?46:90);i++)P.push(mk());
addEventListener('resize',size);
if('IntersectionObserver' in window){new IntersectionObserver(function(es){on=es[0].isIntersecting;if(on)requestAnimationFrame(draw);}).observe(hero);}
function draw(t){if(!on)return;requestAnimationFrame(draw);if(t-last<33)return;last=t;cx.clearRect(0,0,W,H);
for(var i=0;i<P.length;i++){var p=P[i];p.y-=p.v;p.x+=Math.sin(t/1900+p.p)*.12;if(p.y<-6){p.y=H+6;p.x=Math.random()*W;}
var a=.25+.75*Math.abs(Math.sin(t/900*p.s+p.p));cx.globalAlpha=a*.85;cx.fillStyle='#f0d9a4';cx.beginPath();cx.arc(p.x,p.y,p.r,0,6.28);cx.fill();
}
cx.globalAlpha=1;}
requestAnimationFrame(draw);
});
