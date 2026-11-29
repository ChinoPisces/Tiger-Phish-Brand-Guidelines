/* Brand guidelines template: fills brand values from the CMS-bound data block, then runs the page behaviour. */
(function () {
  var doc = document, root = doc.documentElement;
  // Images can't carry custom attributes in Webflow, so their markers live on fixed order / wrappers.
  var VARIANTS = ['side-light', 'side-original', 'side-outlined', 'vertical-light', 'vertical-original', 'vertical-outlined',
    'wide-light', 'wide-original', 'wide-outlined', 'monogram-full-color', 'monogram-two-color', 'monogram-one-color', 'monogram-black-white'];
  var bd = doc.querySelector('.bgl-brand-data');
  if (bd) bd.querySelectorAll('img').forEach(function (im, i) { if (VARIANTS[i]) im.setAttribute('data-variant', VARIANTS[i]); });
  doc.querySelectorAll('[data-img-lockup]').forEach(function (st) {
    var im = st.querySelector('img'); if (im) im.setAttribute('data-lockup', st.getAttribute('data-img-lockup'));
  });
  doc.querySelectorAll('[data-img]').forEach(function (w) {
    var im = w.querySelector('img'); if (im) im.setAttribute('data-bind-image', w.getAttribute('data-img'));
  });
  var data = {};
  var scratch = doc.createElement('div');
  doc.querySelectorAll('[data-brand-source]').forEach(function (el) {
    // Keep line breaks (multi-line plain-text fields render as <br> or raw newlines).
    scratch.innerHTML = el.innerHTML.replace(/<br\s*\/?>/gi, '\n');
    data[el.getAttribute('data-brand-source')] = (scratch.textContent || '').trim();
  });
  // "Template copy" field: one "key: text" per line; "quote: text | author | url" lines feed the quote rotation.
  var quotes = [];
  (data['template-copy'] || '').split(/\n+/).forEach(function (line) {
    var m = line.match(/^\s*([\w-]+)\s*:\s*(.+?)\s*$/);
    if (!m) return;
    if (m[1] === 'quote') {
      var q = m[2].split('|').map(function (x) { return x.trim(); });
      if (q[0] && q[1]) quotes.push([q[0], q[1], q[2] || '']);
    } else if (!data[m[1]]) {
      data[m[1]] = m[2];
    }
  });
  window.bglQuotes = quotes;
  window.bglBrand = data;

  // Inline brand words (name, color names, font names) written into static template copy.
  doc.querySelectorAll('[data-brand]').forEach(function (el) {
    var v = data[el.getAttribute('data-brand')];
    if (!v) return;
    if (el.getAttribute('data-case') === 'lower') v = v.toLowerCase();
    el.textContent = el.getAttribute('data-pad') === 'left' ? ' ' + v : v;
  });
  var lockupLabel = doc.querySelector('.bgl-hero-lockup');
  if (lockupLabel && data.name) lockupLabel.setAttribute('aria-label', data.name + ' vertical lockup');

  // Font specimen links.
  doc.querySelectorAll('[data-font-link]').forEach(function (a) {
    var f = data[a.getAttribute('data-font-link')];
    if (f) a.href = 'https://fonts.google.com/specimen/' + encodeURIComponent(f).replace(/%20/g, '+');
  });

  // Image sources from the CMS-bound images.
  function src(key) {
    var img = doc.querySelector('img[data-variant="' + key + '"]') || doc.querySelector('img[data-bind-image="' + key + '"]');
    return img ? img.getAttribute('src') || '' : '';
  }
  window.bglSwap = function (img, key) {
    var s = src(key);
    if (!s) return;
    img.removeAttribute('srcset'); img.removeAttribute('sizes');
    img.src = s;
  };
  doc.querySelectorAll('[data-asset]').forEach(function (a) {
    var s = src(a.getAttribute('data-asset'));
    if (s) a.href = s; else a.hidden = true;
  });
  doc.querySelectorAll('img[data-lockup]').forEach(function (img) { window.bglSwap(img, img.dataset.lockup + '-outlined'); });

  // Header morph: crop boxes cut from the supplied lockups. Format per line or ";":
  //   piece=lockup-variant:x y w h   e.g. monogram=vertical-original:0 0 831 1043
  var crops = (data['hero-crops'] || '').split(/[;\n]+/);
  crops.forEach(function (line) {
    var m = line.trim().match(/^([\w-]+)\s*=\s*([\w-]+)\s*:\s*([\d.\s-]+)$/);
    if (!m) return;
    var piece = doc.querySelector('.bgl-morph-' + m[1]);
    var svg = piece && piece.querySelector('svg');
    var image = svg && svg.querySelector('image');
    var s = src(m[2]);
    if (!image || !s) return;
    svg.setAttribute('viewBox', m[3].trim().split(/\s+/).join(' '));
    image.setAttribute('href', s);
    var probe = new Image();
    probe.onload = function () { image.setAttribute('width', probe.naturalWidth); image.setAttribute('height', probe.naturalHeight); };
    probe.src = s;
  });

  // Swatch values from the brand color variables.
  var probeEl = doc.createElement('span');
  probeEl.style.display = 'none';
  doc.body.appendChild(probeEl);
  function rgbOf(role) {
    probeEl.style.color = 'var(--brand-' + role.replace(/^secondary-/, 'sec-') + ')';
    var m = getComputedStyle(probeEl).color.match(/[\d.]+/g) || [0, 0, 0];
    return m.slice(0, 3).map(function (n) { return Math.round(+n); });
  }
  function hex(rgb) { return '#' + rgb.map(function (n) { return ('0' + n.toString(16)).slice(-2); }).join('').toUpperCase(); }
  doc.querySelectorAll('[data-swatch-hex]').forEach(function (el) { el.textContent = hex(rgbOf(el.getAttribute('data-swatch-hex'))); });
  doc.querySelectorAll('[data-swatch-rgb]').forEach(function (el) { el.textContent = 'RGB ' + rgbOf(el.getAttribute('data-swatch-rgb')).join(', '); });
  doc.querySelectorAll('[data-copy-var]').forEach(function (el) { el.setAttribute('data-copy', hex(rgbOf(el.getAttribute('data-copy-var')))); });
  probeEl.remove();

  // Links that act as buttons.
  doc.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-btn]');
    if (b) e.preventDefault();
  }, true);
  // In-page links: let the browser scroll (CSS smooth scroll + scroll-margin-top), as on the
  // original page. webflow.js otherwise intercepts them from the document and offsets the
  // scroll by the full height of the fixed <header>, stopping ~380px short.
  doc.querySelectorAll('a[href^="#"]:not([href="#"])').forEach(function (a) {
    a.addEventListener('click', function (e) { e.stopPropagation(); });
  });
  doc.addEventListener('keydown', function (e) {
    if (e.key !== ' ') return;
    var b = e.target.closest && e.target.closest('[data-btn]');
    if (b) { e.preventDefault(); b.click(); }
  });
})();

const stickyHeader=document.getElementById('overview');const headerSpacer=document.querySelector('.bgl-header-spacer');let fullHeaderHeight=0,fullHeadlineSize=0,headerFrame=false;const mix=(a,b,t)=>a+(b-a)*t;function headerGeometry(){const main=document.querySelector('main');const mr=main.getBoundingClientRect();const cs=getComputedStyle(main);const gutter=parseFloat(cs.paddingLeft);const left=mr.left;const available=mr.width-parseFloat(cs.paddingRight);const mobile=innerWidth<=580;const startLogo=mobile?92:160;const endLogo=mobile?92:148;const rightPad=mobile?24:40;const minWidth=mobile?available:Math.min(available,Math.max(520,innerWidth/2-left+rightPad+startLogo/2));return{left,available,gutter,startLogo,endLogo,rightPad,minWidth,mobile};}function measureHeader(){stickyHeader.classList.remove('scroll-morph');const g=headerGeometry();stickyHeader.style.width=g.minWidth+'px';fullHeaderHeight=stickyHeader.getBoundingClientRect().height;fullHeadlineSize=parseFloat(getComputedStyle(stickyHeader.querySelector('h1')).fontSize);headerSpacer.style.height=fullHeaderHeight+'px';headerSpacer.classList.add('is-active');stickyHeader.classList.add('scroll-morph');stickyHeader.style.removeProperty('width');syncHeader();}function renderMovingLockup(root,w,h,t,u){const layouts=[{w:831,h:1741,monogram:[0,0,831,1043],tiger:[27,1112,774,287],phish:[6,1455,819,286],chinese:[0,1112,0,287]},{w:2199,h:1052,monogram:[0,0,831,1043],tiger:[832,27,1282,473],phish:[843,578,1356,474],chinese:[832,27,0,473]},{w:3422,h:692,monogram:[1468,0,552,692],tiger:[171,140,1282,473],phish:[2066,140,1356,473],chinese:[0,146,151,462]}];function fit(l,k){const scale=Math.min(w/l.w,h/l.h);const p=l[k];return[(w-l.w*scale)/2+p[0]*scale,(h-l.h*scale)/2+p[1]*scale,p[2]*scale,p[3]*scale];}const smooth=x=>x*x*(3-2*x);t=smooth(t);u=smooth(u);for(const name of ['monogram','tiger','phish','chinese']){const a=fit(layouts[0],name),b=fit(layouts[1],name),c=fit(layouts[2],name);const box=a.map((v,i)=>mix(mix(v,b[i],t),c[i],u));const initialScale=mix(2/3,1,Math.max(t,u));box[0]=w/2+(box[0]-w/2)*initialScale;box[1]=h/2+(box[1]-h/2)*initialScale;box[2]*=initialScale;box[3]*=initialScale;const el=root.querySelector('.bgl-morph-'+name);el.style.transform='translate('+box[0]+'px,'+box[1]+'px)';el.style.width=box[2]+'px';el.style.height=box[3]+'px';if(name==='chinese')el.style.clipPath='inset(0 0 '+((1-u)*100)+'% 0)';}}const lockupMotion={side:{value:0,from:0,target:0,start:0},wide:{value:0,from:0,target:0,start:0}};lockupMotion.displayWide={value:0,from:0,target:0,start:0};let lockupMotionFrame=0;function animatedLockupValue(name,target){const motion=lockupMotion[name];const now=performance.now();if(motion.target!==target){motion.from=motion.value;motion.target=target;motion.start=now;}const progress=Math.min(1,(now-motion.start)/260);motion.value=mix(motion.from,motion.target,progress);if(progress<1&&!lockupMotionFrame){lockupMotionFrame=requestAnimationFrame(()=>{lockupMotionFrame=0;syncHeader();});}return motion.value;}function syncHeader(){const g=headerGeometry();const y=Math.max(0,scrollY);const collapse=Math.min(1,y/220);stickyHeader.classList.toggle('is-transitioning',y>24&&collapse<1);stickyHeader.classList.toggle('is-fully-collapsed',collapse===1);const docMax=Math.max(1,document.documentElement.scrollHeight-innerHeight);const journey=Math.min(1,y/docMax);const sideT=animatedLockupValue('side',y>24?1:0);const wideT=animatedLockupValue('wide',journey>=2/3?1:0);if(y<=24)stickyHeader.dataset.scrollWide='false';else if(collapse===1)stickyHeader.dataset.scrollWide='true';const displayWideT=animatedLockupValue('displayWide',stickyHeader.dataset.scrollWide==='true'?1:0);const finalWidth=g.mobile?Math.min(180,g.available*.45):280;const logoWidth=mix(mix(g.startLogo,g.endLogo,collapse),finalWidth,wideT);const endCenter=g.left+g.available-g.rightPad-finalWidth/2;const startCenter=g.left+g.minWidth-g.rightPad-g.startLogo/2;const center=mix(startCenter,endCenter,journey);const padRight=mix(g.mobile?32:110,g.rightPad,collapse);const width=Math.min(g.available,center-g.left+padRight+logoWidth/2);const displayLogoWidth=g.mobile?Math.min(180,g.available*.45):280;const liquidProgress=document.documentElement.classList.contains('intro-active')?Number(stickyHeader.dataset.liquidProgress||0):1;const stoppedCenter=Math.min(center-g.left,g.available/2,Math.max(displayLogoWidth/2,width*liquidProgress-displayLogoWidth/2-60))-24*Math.sin(Math.PI*collapse);stickyHeader.style.setProperty('--logo-fixed-center',stoppedCenter+'px');stickyHeader.style.setProperty('--display-logo-width',displayLogoWidth+'px');const sloganLeft=g.available/2+displayLogoWidth/2+24;const sloganWidth=Math.max(0,g.available-sloganLeft-24);const sloganReveal=Math.max(0,Math.min(sloganWidth,width*liquidProgress-sloganLeft-32));stickyHeader.style.setProperty('--slogan-left',sloganLeft+'px');stickyHeader.style.setProperty('--slogan-width',sloganWidth+'px');stickyHeader.style.setProperty('--slogan-reveal',sloganReveal+'px');const compactHeight=g.mobile?76:84;const height=mix(fullHeaderHeight,compactHeight,collapse);const props={'--morph-left':(g.left-1)+'px','--morph-top':Math.max(0,32-y)+'px','--morph-width':width+'px','--morph-height':height+'px','--morph-pad-y':mix(g.mobile?28:48,12,collapse)+'px','--morph-pad-right':padRight+'px','--morph-logo-width':logoWidth+'px','--morph-logo-height':mix(g.mobile?220:330,60,collapse)+'px','--morph-radius':Math.max(38,height/2)+'px','--morph-font':mix(fullHeadlineSize,g.mobile?18:32,collapse)+'px','--morph-title-margin':mix(18,0,collapse)+'px','--morph-details':String(Math.max(0,1-collapse*2.5)),'--morph-visibility':collapse>.6?'hidden':'visible','--morph-details-height':mix(120,0,collapse)+'px','--morph-copy-gap':mix(8,0,collapse)+'px'};for(const[k,v]of Object.entries(props))stickyHeader.style.setProperty(k,v);const vertical=1-sideT;const lockup=stickyHeader.querySelector('.bgl-hero-lockup');renderMovingLockup(lockup,displayLogoWidth,mix(g.mobile?220:330,60,collapse),sideT,displayWideT);const brandName=(window.bglBrand&&window.bglBrand.name)||'Tiger Phish';lockup.setAttribute('aria-label',brandName+(displayWideT>.5?' wide lockup':vertical>.5?' vertical lockup':' side-by-side lockup'));document.body.classList.toggle('has-compact-header',y>0);}function updateChapterStripes(){const headerBottom=stickyHeader.getBoundingClientRect().bottom;document.querySelectorAll('.bgl-chapter-stripe-window').forEach(stripe=>{const rect=stripe.getBoundingClientRect();const emerged=rect.top<innerHeight-24&&rect.top>headerBottom+32;stripe.classList.toggle('is-emerged',emerged);});document.querySelectorAll('.bgl-secondary-blob-window').forEach(stripe=>{const rect=stripe.getBoundingClientRect();stripe.classList.toggle('is-emerged',rect.top<innerHeight-24&&rect.bottom>headerBottom+32);});document.querySelectorAll('.bgl-motion-note-window').forEach(window=>{const rect=window.getBoundingClientRect();window.classList.toggle('is-emerged',rect.top<innerHeight-24&&rect.bottom>headerBottom+32);window.style.setProperty('--motion-tab-top',Math.max(32,Math.min(rect.height-96,Math.max(headerBottom+24,innerHeight*.5)-rect.top))+'px');});} function updatePreviewStripe(){const display=document.querySelector('.bgl-logo-display');const track=document.querySelector('.bgl-preview-stripe-track');const rect=display.getBoundingClientRect();const top=innerWidth<=650?92:104;const headline=display.querySelector('.bgl-chapter-stripe-window');const start=headline.getBoundingClientRect().top-rect.top;const offset=Math.max(start,Math.min(display.offsetHeight-track.offsetHeight,top-rect.top));track.style.setProperty('--preview-offset',offset+'px');const headerBottom=stickyHeader.getBoundingClientRect().bottom;const emerged=rect.top<innerHeight-24&&rect.bottom>headerBottom+track.offsetHeight+32;track.classList.toggle('is-emerged',emerged);const bulge=track.querySelector('.bgl-preview-bulge');bulge.inert=!emerged;bulge.setAttribute('aria-hidden',String(!emerged));}function paintScroll(){syncHeader();updatePreviewStripe();updateChapterStripes();headerFrame=false;}window.addEventListener('scroll',()=>{if(!headerFrame){headerFrame=true;requestAnimationFrame(paintScroll);}},{passive:true});window.addEventListener('resize',()=>{measureHeader();updatePreviewStripe();updateChapterStripes();});window.addEventListener('load',()=>{measureHeader();updatePreviewStripe();updateChapterStripes();});document.querySelectorAll('a[href="#overview"]').forEach(link=>link.addEventListener('click',event=>{event.preventDefault();window.scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});history.replaceState(null,'','#overview');paintScroll();}));measureHeader();updateChapterStripes();const gridToggle=document.querySelector(".bgl-grid-toggle");gridToggle.addEventListener("click",()=>{const on=gridToggle.getAttribute("aria-pressed")!=="true";gridToggle.setAttribute("aria-pressed",String(on));document.body.classList.toggle("page-grid-on",on);gridToggle.textContent=on?"Hide layout grid":"Show layout grid";});document.querySelectorAll('.bgl-controls [data-btn]').forEach(button=>button.addEventListener('click',()=>{document.querySelectorAll('.bgl-controls [data-btn]').forEach(item=>item.setAttribute('aria-pressed',String(item===button)));document.querySelectorAll('.bgl-stage').forEach(stage=>stage.dataset.bg=button.dataset.bg);document.querySelectorAll('[data-lockup]').forEach(img=>{const variant=button.dataset.bg==='light'?'light':button.dataset.bg==='dark'?'original':'outlined';bglSwap(img,img.dataset.lockup+'-'+variant);img.alt=img.dataset.lockup+' logo lockup — '+variant+' lettering';});}));document.querySelectorAll('[data-copy]').forEach(button=>button.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(button.dataset.copy);button.textContent='Copied';setTimeout(()=>button.textContent='Copy HEX',1500);}catch{button.textContent=button.dataset.copy;}}));const motionNoteWindow=document.querySelector('.bgl-motion-note-window');const motionNote=motionNoteWindow.querySelector('.bgl-motion-note');const hideMotionNote=motionNoteWindow.querySelector('.bgl-motion-note-cta');const showMotionNote=motionNoteWindow.querySelector('.bgl-motion-note-tab');function setMotionNoteDismissed(dismissed){motionNoteWindow.classList.toggle('is-dismissed',dismissed);motionNote.inert=dismissed;motionNote.setAttribute('aria-hidden',String(dismissed));hideMotionNote.setAttribute('aria-expanded',String(!dismissed));showMotionNote.setAttribute('aria-expanded',String(!dismissed));showMotionNote.tabIndex=dismissed?0:-1;updateChapterStripes();if(dismissed)showMotionNote.focus({preventScroll:true});else hideMotionNote.focus({preventScroll:true});}hideMotionNote.addEventListener('click',()=>setMotionNoteDismissed(true));showMotionNote.tabIndex=-1;showMotionNote.addEventListener('click',()=>setMotionNoteDismissed(false));const brandQuotes=(window.bglQuotes&&window.bglQuotes.length)?window.bglQuotes:[["The skill of data storytelling is removing the noise and focusing people’s attention on the key insights.", "Brent Dykes", "https://mitsloan.mit.edu/ideas-made-to-matter/15-quotes-and-stats-to-help-boost-your-data-and-analytics-savvy"], ["There is no such thing as information overload. There is only bad design.", "Edward Tufte", "https://thedataliteracyproject.org/20-best-data-visualization-quotes/"], ["AI is data, and data can only look backwards. Creativity looks forwards.", "Strauss Zelnick", "https://www.linkedin.com/posts/vanessaholding_ai-is-data-and-data-can-only-look-backwards-activity-7463288361550528513-F2GK"], ["Data beats emotions.", "Sean Rad", "https://medium.com/@meghrajp008/19-inspirational-quotes-about-data-wisdom-for-a-data-driven-world-fcfbe44c496a"], ["Things get done only if the data we gather can inform and inspire those in a position to make a difference.", "Dr. Mike Schmoker", "https://towardsdatascience.com/top-15-famous-data-science-quotes-f2e010b8d214/"], ["The uncreative mind can spot wrong answers, but it takes a very creative mind to spot wrong questions.", "Anthony Jay", "https://www.creativityatwork.com/creativity-quotes-creativity-innovation-in-the-workplace/"]];let quoteIndex=0,quotePaused=matchMedia('(prefers-reduced-motion: reduce)').matches;const quoteCard=document.querySelector('.bgl-quote-rotation');function showBrandQuote(){const q=brandQuotes[quoteIndex];document.getElementById('rotating-quote').textContent='“'+q[0]+'”';document.getElementById('quote-author').textContent='— '+q[1];const src=document.getElementById('quote-source');src.hidden=!q[2];if(q[2])src.href=q[2];}if(window.bglQuotes&&window.bglQuotes.length)showBrandQuote();setInterval(()=>{const r=quoteCard.getBoundingClientRect();if(!quotePaused&&!document.hidden&&!quoteCard.matches(':hover')&&!quoteCard.contains(document.activeElement)&&r.top<innerHeight&&r.bottom>0){quoteIndex=(quoteIndex+1)%brandQuotes.length;showBrandQuote();}},10000);const fontBackgroundWindow=document.querySelector('.bgl-font-background-window');function updateFontBackgroundPosition(){const library=document.querySelector('.bgl-font-specimen-library'),cards=library.querySelector('.bgl-font-family-columns'),rect=library.getBoundingClientRect(),height=fontBackgroundWindow.offsetHeight,top=innerWidth<=650?92:104;const end=cards.offsetTop+cards.offsetHeight;const start=library.querySelector('h2').getBoundingClientRect().top-rect.top-32;const offset=Math.max(start,Math.min(end-height,top-rect.top));fontBackgroundWindow.style.setProperty('--font-follow-offset',offset+'px');fontBackgroundWindow.classList.toggle('is-emerged',rect.top<innerHeight-24&&rect.top+end>top+height);}window.addEventListener('scroll',()=>requestAnimationFrame(updateFontBackgroundPosition),{passive:true});window.addEventListener('resize',updateFontBackgroundPosition);window.addEventListener('load',updateFontBackgroundPosition);updateFontBackgroundPosition();const fontPalettes={white:['#FFFFFF','var(--brand-ink)','var(--brand-ink-muted)','color-mix(in srgb,var(--brand-ink) 15%,transparent)'],mist:['var(--brand-mist)','var(--brand-ink)','var(--brand-ink-muted)','color-mix(in srgb,var(--brand-ink) 15%,transparent)'],navy:['var(--brand-ink)','#FFFFFF','#d9e6f2','#ffffff40'],yellow:['var(--brand-accent)','var(--brand-ink)','var(--brand-ink)','color-mix(in srgb,var(--brand-ink) 25%,transparent)'],sea:['var(--brand-sec-1)','var(--brand-ink)','var(--brand-ink)','color-mix(in srgb,var(--brand-ink) 25%,transparent)']};document.querySelectorAll('[data-font-background]').forEach(button=>button.addEventListener('click',()=>{const palette=fontPalettes[button.dataset.fontBackground],library=document.querySelector('.bgl-font-specimen-library');['--font-card-bg','--font-card-ink','--font-card-muted','--font-card-rule'].forEach((key,i)=>library.style.setProperty(key,palette[i]));document.querySelectorAll('[data-font-background]').forEach(item=>item.setAttribute('aria-pressed',String(item===button)));}));const symbolBackgroundWindow=document.querySelector('.bgl-symbol-background-window');function updateSymbolBackgroundPosition(){const library=document.querySelector('.bgl-symbol-preview-library'),grid=library.querySelector('.bgl-symbol-library-grid'),rect=library.getBoundingClientRect(),height=symbolBackgroundWindow.offsetHeight,top=innerWidth<=650?92:104,end=grid.offsetTop+grid.offsetHeight;const start=document.querySelector('#symbology .bgl-chapter-stripe-window').getBoundingClientRect().top-rect.top-32;symbolBackgroundWindow.style.setProperty('--symbol-follow-offset',Math.max(start,Math.min(end-height,top-rect.top))+'px');symbolBackgroundWindow.classList.toggle('is-emerged',rect.top<innerHeight-24&&rect.top+end>top+height);}window.addEventListener('scroll',()=>requestAnimationFrame(updateSymbolBackgroundPosition),{passive:true});window.addEventListener('resize',updateSymbolBackgroundPosition);window.addEventListener('load',updateSymbolBackgroundPosition);updateSymbolBackgroundPosition();document.querySelectorAll('[data-symbol-background]').forEach(button=>button.addEventListener('click',()=>{const key=button.dataset.symbolBackground,palette=fontPalettes[key],library=document.querySelector('.bgl-symbol-preview-library');library.style.setProperty('--symbol-bg',palette[0]);library.style.setProperty('--symbol-ink',key==='navy'?'var(--brand-accent)':'var(--brand-ink)');document.querySelectorAll('[data-symbol-background]').forEach(item=>item.setAttribute('aria-pressed',String(item===button)));}));const gooeyIntro=document.querySelector('.bgl-gooey-intro-window');new IntersectionObserver(entries=>{for(const entry of entries)entry.target.classList.toggle('is-emerged',entry.isIntersecting);},{threshold:0.1}).observe(gooeyIntro);let gooeyFrame=false;function updateGooeyScroll(){const windowEl=document.querySelector('.bgl-gooey-intro-window'),panel=windowEl.querySelector('.bgl-gooey-intro'),viewport=windowEl.querySelector('.bgl-gooey-text-viewport'),text=windowEl.querySelector('.bgl-gooey-text-content');if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;const rect=windowEl.getBoundingClientRect(),top=document.getElementById('overview').getBoundingClientRect().bottom+24,travel=Math.max(0,windowEl.clientHeight-panel.offsetHeight);const progress=Math.max(0,Math.min(1,(top-rect.top)/Math.max(1,travel)));windowEl.style.setProperty('--gooey-follow',Math.min(travel,Math.max(0,top-rect.top))+'px');windowEl.style.setProperty('--gooey-text-offset',progress*Math.max(0,text.scrollHeight-viewport.clientHeight)+'px');}window.addEventListener('scroll',()=>{if(!gooeyFrame){gooeyFrame=true;requestAnimationFrame(()=>{updateGooeyScroll();gooeyFrame=false;});}},{passive:true});window.addEventListener('resize',updateGooeyScroll);window.addEventListener('load',updateGooeyScroll);document.fonts.ready.then(updateGooeyScroll);updateGooeyScroll();
let arrivalBlobsReady=!document.documentElement.classList.contains('intro-active');let arrivalRightReady=arrivalBlobsReady;let arrivalRightRailTop=0;let arrivalLeftRailBottom=Infinity;
const liquidPanel=document.querySelector('.bgl-gooey-intro'),liquidSvg=liquidPanel.querySelector('.bgl-gooey-liquid'),liquidPath=liquidSvg.querySelector('path');
let liquidAmount=0,liquidTarget=0,liquidTick=0,liquidLast=0;
function paintLiquid(){
 liquidSvg.style.visibility=liquidAmount===0?'hidden':'visible';
 const w=liquidPanel.clientWidth,h=liquidPanel.clientHeight,p=liquidAmount,r=Math.min(h/2,w/2),left=w*(1-p),cap=Math.min(r,w*p),top=0,bottom=h,railTop=document.documentElement.classList.contains('intro-active')?Math.max(-40,Math.min(h*.75,arrivalRightRailTop-liquidPanel.getBoundingClientRect().top)):-40,railBottom=h+40,shoulder=left+cap,neck=w-Math.min(90,w*.2)*p;
 liquidSvg.setAttribute('viewBox',`0 -48 ${w} ${h+96}`);
 liquidPath.setAttribute('d',`M ${w+2} ${railTop} C ${w-2} ${railTop+28*p} ${w-10*p} ${top} ${neck} ${top} C ${neck-(w-left)*.26} ${top+Math.sin(p*Math.PI)*18} ${shoulder+cap*.25} ${top} ${shoulder} ${top} C ${left+cap*.448} ${top} ${left} ${h*.224} ${left} ${h/2} C ${left} ${h*.776} ${left+cap*.448} ${bottom} ${shoulder} ${bottom} C ${shoulder+cap*.25} ${bottom} ${neck-(w-left)*.26} ${bottom-Math.sin(p*Math.PI)*18} ${neck} ${bottom} C ${w-10*p} ${bottom} ${w-2} ${railBottom-28*p} ${w+2} ${railBottom} Z`);
 liquidPanel.style.setProperty('--liquid-copy',Math.max(0,Math.min(1,(p-.82)/.18)));
 liquidPanel.style.setProperty('--liquid-content-visibility',p>.82?'visible':'hidden');liquidPanel.style.setProperty('--liquid-copy-x',((1-Math.max(0,Math.min(1,(p-.82)/.18)))*24)+'px');
}
function stepLiquid(now){const dt=Math.min(40,now-(liquidLast||now-16));liquidLast=now;liquidAmount+=(liquidTarget-liquidAmount)*(1-Math.exp(-dt/115));if(Math.abs(liquidTarget-liquidAmount)<.001)liquidAmount=liquidTarget;paintLiquid();if(liquidAmount!==liquidTarget)liquidTick=requestAnimationFrame(stepLiquid);else{liquidTick=0;liquidLast=0;}}
function targetLiquid(){liquidTarget=arrivalRightReady&&gooeyIntro.classList.contains('is-emerged')?1:0;if(matchMedia('(prefers-reduced-motion:reduce)').matches){liquidAmount=liquidTarget;paintLiquid();return;}if(!liquidTick)liquidTick=requestAnimationFrame(stepLiquid);}
document.addEventListener('arrival-finished',()=>{targetLiquid();cancelAnimationFrame(liquidTick);liquidTick=0;liquidLast=0;liquidAmount=liquidTarget;paintLiquid();});document.addEventListener('arrival-right-ready',targetLiquid);document.addEventListener('arrival-blobs-ready',targetLiquid);new MutationObserver(targetLiquid).observe(gooeyIntro,{attributes:true,attributeFilter:['class']});new ResizeObserver(paintLiquid).observe(liquidPanel);targetLiquid();

// Reuse the approved liquid contour and delayed copy timing on every rail blob.
const railMotionReduced=matchMedia('(prefers-reduced-motion:reduce)');
function attachRailLiquid(panel,host,left,tab=false){
 if(tab){const label=document.createElement('span');label.textContent=panel.textContent;panel.replaceChildren(label);}
 const original=getComputedStyle(panel),color=original.backgroundColor,ns='http://www.w3.org/2000/svg';
 const surface=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');surface.classList.add('rail-liquid-surface');surface.style.visibility='hidden';surface.setAttribute('aria-hidden','true');surface.setAttribute('focusable','false');path.style.fill=color;surface.append(path);panel.prepend(surface);panel.classList.add('rail-liquid-panel');panel.classList.toggle('rail-from-right',!left);
 let amount=0,target=0,frame=0,last=0;
 function paint(){const w=panel.clientWidth,h=panel.clientHeight;if(!w||!h)return;surface.style.visibility=amount===0?'hidden':'visible';if(host===stickyHeader){panel.dataset.liquidProgress=String(amount);syncHeader();}const p=amount,style=getComputedStyle(panel),radius=parseFloat(left?style.borderTopRightRadius:style.borderTopLeftRadius)||h/2,r=Math.min(radius,h/2,w/2),edge=w*(1-p),cap=Math.min(r,w*p),shoulder=edge+cap,neck=w-Math.min(40,w*.15)*p,j=32,join=1,topJ=left&&document.documentElement.classList.contains('intro-active')&&!document.documentElement.classList.contains('intro-upper-ready')?0:j,topJoin=topJ?1:0,bottomAnchor=host===stickyHeader&&document.documentElement.classList.contains('intro-active')?Math.max(h*.25,Math.min(h+j,arrivalLeftRailBottom-panel.getBoundingClientRect().top)):h+j,bottomJoin=Math.max(0,Math.min(1,(bottomAnchor-h)/j)),flow=Math.sin(p*Math.PI)*Math.min(18,h*.12);
 surface.setAttribute('viewBox',`0 -48 ${w} ${h+96}`);path.setAttribute('transform',left?`translate(${w} 0) scale(-1 1)`:'');
 path.setAttribute('d',`M ${w+2} ${-topJ} C ${w-2} ${-topJ+28*p*topJoin} ${w-10*p} 0 ${neck} 0 C ${neck-(w-edge)*.26} ${flow} ${shoulder+cap*.25} 0 ${shoulder} 0 C ${edge+cap*.448} 0 ${edge} ${r*.448} ${edge} ${r} L ${edge} ${h-r} C ${edge} ${h-r*.448} ${edge+cap*.448} ${h} ${shoulder} ${h} C ${shoulder+cap*.25} ${h} ${neck-(w-edge)*.26} ${h-flow} ${neck} ${h} C ${w-10*p} ${h} ${w-2} ${bottomAnchor-28*p*bottomJoin} ${w+2} ${bottomAnchor} Z`);
 panel.style.setProperty('--rail-copy',Math.max(0,Math.min(1,(p-.82)/.18)));panel.style.setProperty('--rail-content-visibility',p>.82?'visible':'hidden');panel.style.setProperty('--rail-copy-x',((left?-1:1)*(1-Math.max(0,Math.min(1,(p-.82)/.18)))*24)+'px');panel.style.pointerEvents=p>.95?'':'none';}
 function tick(now){const dt=Math.min(40,now-(last||now-16));last=now;amount+=(target-amount)*(1-Math.exp(-dt/115));if(Math.abs(target-amount)<.001)amount=target;paint();if(amount!==target)frame=requestAnimationFrame(tick);else{frame=0;last=0;}}
 function sync(){const visible=host===stickyHeader||host.classList.contains('is-emerged');target=arrivalBlobsReady&&(left||arrivalRightReady)&&visible&&(!host.classList.contains('is-dismissed')!==tab)?1:0;if(railMotionReduced.matches){amount=target;paint();}else if(!frame)frame=requestAnimationFrame(tick);}
 document.addEventListener('arrival-finished',()=>{sync();cancelAnimationFrame(frame);frame=0;last=0;amount=target;paint();});if(host===stickyHeader)document.addEventListener('arrival-left-progress',paint);document.addEventListener('arrival-right-ready',sync);document.addEventListener('arrival-upper-ready',paint);document.addEventListener('arrival-blobs-ready',sync);new MutationObserver(sync).observe(host,{attributes:true,attributeFilter:['class']});new ResizeObserver(paint).observe(panel);railMotionReduced.addEventListener('change',sync);sync();
}
for(const panel of document.querySelectorAll('.bgl-chapter-stripe-window .bgl-section-tab'))attachRailLiquid(panel,panel.closest('.bgl-chapter-stripe-window'),true);
for(const [panelSelector,hostSelector,left]of [['.bgl-secondary-blob','.bgl-secondary-blob-window',true],['.bgl-motion-note','.bgl-motion-note-window',false],['.bgl-preview-bulge','.bgl-preview-stripe-track',false],['.bgl-font-background-blob','.bgl-font-background-window',false],['.bgl-symbol-background-blob','.bgl-symbol-background-window',false],['.bgl-data-color-blob','.bgl-data-color-window',false]])for(const panel of document.querySelectorAll(panelSelector))attachRailLiquid(panel,panel.closest(hostSelector),left);
attachRailLiquid(stickyHeader,stickyHeader,true);
const motionTab=document.querySelector('.bgl-motion-note-tab');attachRailLiquid(motionTab,motionTab.closest('.bgl-motion-note-window'),false,true);

const yellowWarningWindow=document.createElement('div');yellowWarningWindow.className='yellow-warning-window';yellowWarningWindow.innerHTML='<div class="yellow-warning-blob" role="status" aria-live="polite" aria-atomic="true"><div class="bgl-eyebrow">Warning</div><h3>Use yellow sparingly.</h3><p>Large areas of yellow can overwhelm the eye. Used sparingly, it draws attention exactly where you need it, making it a powerful choice for calls to action.</p></div>';document.body.append(yellowWarningWindow);
const yellowWarning=yellowWarningWindow.firstElementChild;attachRailLiquid(yellowWarning,yellowWarningWindow,false);let yellowWarningOwner=null;
function syncYellowWarning(){const rect=yellowWarningOwner?.getBoundingClientRect(),headerBottom=stickyHeader.getBoundingClientRect().bottom;const visible=!!rect&&rect.top<innerHeight-48&&rect.bottom>headerBottom+80;yellowWarningWindow.classList.toggle('is-emerged',visible);yellowWarning.setAttribute('aria-hidden',String(!visible));}
document.querySelectorAll('[data-font-background],[data-symbol-background],[data-graph-background]').forEach(button=>button.addEventListener('click',()=>{const isYellow=(button.dataset.fontBackground||button.dataset.symbolBackground||button.dataset.graphBackground)==='yellow';yellowWarningOwner=isYellow?button.closest('.bgl-font-specimen-library,.bgl-symbol-preview-library,#data-display'):null;syncYellowWarning();}));
let yellowWarningFrame=false;window.addEventListener('scroll',()=>{if(!yellowWarningFrame){yellowWarningFrame=true;requestAnimationFrame(()=>{syncYellowWarning();yellowWarningFrame=false;});}},{passive:true});window.addEventListener('resize',syncYellowWarning);syncYellowWarning();



function formInterface(){
 const root=document.documentElement;if(!root.classList.contains('intro-active'))return;
 const ns='http://www.w3.org/2000/svg',tracks=[];for(const [el,color,reverse]of [[document.querySelector('body>aside'),'var(--brand-ink)',false],[document.querySelector('.bgl-brand-stripe-rail'),'var(--brand-mist)',true]]){if(!el)continue;const svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');svg.classList.add('rail-arrival-surface');svg.setAttribute('aria-hidden','true');path.style.fill=color;svg.append(path);el.prepend(svg);tracks.push({el,svg,path,reverse});}
 let start=0,frame=0,finished=false;const clamp=x=>Math.max(0,Math.min(1,x)),ease=x=>{x=clamp(x);return 1-Math.pow(1-x,4);};
 function releaseRight(){if(arrivalRightReady)return;arrivalRightReady=true;document.dispatchEvent(new Event('arrival-right-ready'));}
 function releaseBlobs(){if(arrivalBlobsReady)return;arrivalBlobsReady=true;document.dispatchEvent(new Event('arrival-blobs-ready'));}
 function finish(){if(finished)return;finished=true;cancelAnimationFrame(frame);arrivalLeftRailBottom=Infinity;releaseBlobs();arrivalRightRailTop=0;releaseRight();root.classList.remove('intro-active','intro-upper-ready');document.dispatchEvent(new Event('arrival-finished'));for(const track of tracks)track.svg.remove();root.style.removeProperty('--arrival-nav');root.style.removeProperty('--arrival-reading-y');root.style.removeProperty('--arrival-reading-visibility');}
 function paint(now){if(finished)return;if(!start)start=now;const t=(now-start)/1000;
 for(const {el,svg,path,reverse}of tracks){const w=el.clientWidth,h=el.clientHeight,phase=clamp((t-(reverse?.1:0))/(reverse?1.3:1.15)),g=phase*phase*(3-2*phase),length=h*g,round=Math.min(w*.6,length*.25)*Math.sin(Math.PI*g);if(reverse)arrivalRightRailTop=h-length;else arrivalLeftRailBottom=length;svg.setAttribute('viewBox',`0 0 ${w} ${h}`);path.setAttribute('transform',reverse?`translate(0 ${h}) scale(1 -1)`:'');path.setAttribute('d',g===0?'':`M 0 0 H ${w} V ${Math.max(0,length-round)} Q ${w} ${length+round*.35} ${w*.5} ${length} Q 0 ${length-round*.15} 0 ${Math.max(0,length-round)} Z`);}
 if(t>=.92&&arrivalLeftRailBottom>=stickyHeader.getBoundingClientRect().top+Math.min(100,stickyHeader.clientHeight*.25))releaseBlobs();if(arrivalBlobsReady)document.dispatchEvent(new Event('arrival-left-progress'));if(t>=.92&&arrivalRightRailTop<=liquidPanel.getBoundingClientRect().bottom+40)releaseRight();if(arrivalRightReady&&liquidAmount>0)paintLiquid();if(t>=1&&!root.classList.contains('intro-upper-ready')){root.classList.add('intro-upper-ready');document.dispatchEvent(new Event('arrival-upper-ready'));}root.style.setProperty('--arrival-nav',ease((t-.72)/.55));root.style.setProperty('--arrival-reading-visibility',t>.95?'visible':'hidden');root.style.setProperty('--arrival-reading-y',((1-ease((t-.95)/.45))*24)+'px');if(t>=2){finish();return;}frame=requestAnimationFrame(paint);}
 frame=requestAnimationFrame(paint);setTimeout(finish,2000);
}
formInterface();

// Reveal the quote only after both layout panels have emerged (their slide takes 300ms).
function updateQuoteReveal(){const quote=document.querySelector('.bgl-layout-guidance-right .bgl-quote-rotation');if(!quote)return;const now=performance.now(),headerBottom=stickyHeader.getBoundingClientRect().bottom;let ready=true,wait=0;document.querySelectorAll('.bgl-layout-guidance .bgl-secondary-blob-window,.bgl-layout-guidance .bgl-motion-note-window').forEach(panel=>{if(panel.classList.contains('is-emerged')){if(!panel.emergedAt)panel.emergedAt=now;wait=Math.max(wait,300-(now-panel.emergedAt));}else{panel.emergedAt=0;if(panel.getBoundingClientRect().bottom>headerBottom+32)ready=false;}});const r=quote.getBoundingClientRect();const show=ready&&r.top<innerHeight-24&&r.bottom>headerBottom+32;if(show&&quote.classList.contains('is-waiting'))quote.style.transitionDelay=Math.max(0,Math.round(wait))+'ms';else if(!show)quote.style.transitionDelay='0ms';quote.classList.toggle('is-waiting',!show);}
updateChapterStripes=(update=>function(){update();updateQuoteReveal();})(updateChapterStripes);updateQuoteReveal();

(() => {
  const root = document.getElementById('data-display');
  if (!root) return;
  const navy = 'var(--graph-primary)', sea = 'var(--graph-secondary)';
  const text = (x,y,s,anchor='start') => `<text x="${x}" y="${y}" text-anchor="${anchor}">${s}</text>`;
  const line = (x1,y1,x2,y2) => `<line class="data-axis" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
  const rect = (x,y,w,h,fill=navy) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>`;
  const dot = (x,y,r=6,fill=navy) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
  const path = (d,fill='none',stroke=navy,width=4) => `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const axes = (xTitle,yTitle,max=100) => line(65,35,65,220)+line(65,220,445,220)+text(65,249,'0','middle')+text(445,249,String(max),'middle')+text(255,277,xTitle,'middle')+text(65,23,yTitle);
  const samples = [
    {id:'bar',name:'Bar chart',group:'compare',purpose:'Compare the size of values across categories.',rule:'Start the value axis at zero. Sort categories when the order carries no meaning.',headers:['Programme','Households'],rows:[['A',80],['B',60],['C',35]],description:'Programme A reaches 80 households, B reaches 60, and C reaches 35.',draw:()=> axes('Households','Programme')+['A','B','C'].map((s,i)=>text(38,73+i*58,s)+rect(65,52+i*58,[304,228,133][i],28)+text([380,304,209][i],74+i*58,[80,60,35][i])).join('')},
    {id:'line',name:'Line chart',group:'change',purpose:'Show a trend across ordered points in time.',rule:'Keep time spacing proportional and leave gaps where observations are missing.',headers:['Year','Access (%)'],rows:[[2021,40],[2022,55],[2023,50],[2024,75]],description:'Illustrative access rises overall from 40% to 75%, with a dip in 2023.',draw:()=>line(65,40,65,220)+line(65,220,445,220)+text(58,47,'100','end')+text(58,224,'0','end')+text(65,23,'Access (%)')+path('M65 148 L190 121 L315 130 L440 85')+[65,190,315,440].map((x,i)=>dot(x,[148,121,130,85][i])+text(x,251,['2021','2022','2023','2024'][i],'middle')).join('')},
    {id:'area',name:'Area chart',group:'change',purpose:'Emphasize how a total changes over time.',rule:'Use a zero baseline. Avoid overlapping opaque areas that hide one another.',headers:['Year','Sites served'],rows:[[2021,20],[2022,35],[2023,55],[2024,70]],description:'The number of sites served increases from 20 to 70.',draw:()=>line(65,40,65,220)+line(65,220,445,220)+text(58,47,'100','end')+text(58,224,'0','end')+text(65,23,'Sites served')+path('M65 184 L190 157 L315 121 L440 94 L440 220 L65 220 Z',sea,'none',0)+path('M65 184 L190 157 L315 121 L440 94')+[65,190,315,440].map((x,i)=>text(x,251,['2021','2022','2023','2024'][i],'middle')).join('')},
    {id:'dot',name:'Dot plot',group:'compare',purpose:'Compare estimates without the visual weight of bars.',rule:'Label the scale clearly. Add uncertainty ranges only when the data supports them.',headers:['District','Coverage (%)'],rows:[['A',45],['B',65],['C',85]],description:'Coverage estimates are 45%, 65%, and 85% for districts A, B, and C.',draw:()=>axes('Coverage (%)','District')+['A','B','C'].map((s,i)=>text(38,76+i*60,s)+dot(65+[45,65,85][i]*3.8,70+i*60,8)+text(82+[45,65,85][i]*3.8,77+i*60,[45,65,85][i])).join('')},
    {id:'slope',name:'Slope chart',group:'change',purpose:'Compare the change between two moments.',rule:'Keep both sides on the same scale and directly label the endpoints.',headers:['Group','2020 (%)','2024 (%)'],rows:[['A',40,70],['B',60,80]],description:'Group A rises from 40% to 70%, while group B rises from 60% to 80%.',draw:()=>text(100,249,'2020','middle')+text(380,249,'2024','middle')+text(65,23,'Coverage (%)')+line(100,40,100,220)+line(380,40,380,220)+path('M100 148 L380 94')+path('M100 112 L380 76','none',navy,2)+text(86,154,'A 40','end')+text(392,102,'70')+text(86,113,'B 60','end')+text(392,74,'80')},
    {id:'scatter',name:'Scatter plot',group:'relationships',purpose:'Explore the relationship between two numeric measures.',rule:'Association does not establish cause. Use transparency or aggregation for dense data.',headers:['Site','Travel time (min)','Coverage (%)'],rows:[['A',10,85],['B',20,70],['C',30,75],['D',40,45],['E',50,40],['F',60,25]],description:'Six fictional sites show lower coverage generally associated with longer travel time; this is not causal evidence.',draw:()=>axes('Travel time (min)','Coverage (%)',60)+text(56,48,'100','end')+[[10,85],[20,70],[30,75],[40,45],[50,40],[60,25]].map(([x,y])=>dot(65+x/60*380,220-y*1.8,7)).join('')},
    {id:'histogram',name:'Histogram',group:'distribution',purpose:'Reveal how observations are distributed across numeric ranges.',rule:'Use consistent bin widths and show the full range, including empty bins.',headers:['Travel time (min)','Households'],rows:[['0–10',10],['10–20',25],['20–30',40],['30–40',30],['40–50',15]],description:'Travel times peak in the 20–30 minute range, with 40 households.',draw:()=>line(65,40,65,220)+line(65,220,445,220)+text(65,23,'Households')+text(56,48,'40','end')+text(56,225,'0','end')+[10,25,40,30,15].map((n,i)=>rect(65+i*76,220-n*4.3,74,n*4.3)).join('')+[0,10,20,30,40,50].map((n,i)=>text(65+i*76,249,n,'middle')).join('')+text(255,277,'Travel time (min)','middle')},
    {id:'box',name:'Box plot',group:'distribution',purpose:'Compare the spread and middle of multiple distributions.',rule:'Explain the median, quartiles, and whisker convention. Do not hide sample sizes.',headers:['District (n=20)','Min','Q1','Median','Q3','Max'],rows:[['A',10,20,30,40,60],['B',20,30,45,60,80]],description:'Travel time in district A has median 30 minutes and range 10–60; district B has median 45 and range 20–80. Whiskers show minimum and maximum.',draw:()=>axes('Travel time (min)','District')+[[10,20,30,40,60],[20,30,45,60,80]].map((v,i)=>{const y=88+i*85,x=n=>65+n*3.8;return text(30,y+7,['A','B'][i])+path(`M${x(v[0])} ${y} H${x(v[4])}`,'none',navy,2)+path(`M${x(v[0])} ${y-10} V${y+10} M${x(v[4])} ${y-10} V${y+10}`,'none',navy,2)+rect(x(v[1]),y-20,x(v[3])-x(v[1]),40,sea)+path(`M${x(v[2])} ${y-20} V${y+20}`);}).join('')},
    {id:'heatmap',name:'Heatmap',group:'relationships',purpose:'Find patterns across two categorical dimensions.',rule:'Use a sequential scale for magnitude and label missing data separately from zero.',headers:['District','Jan','Feb','Mar','Apr'],rows:[['A',20,40,80,60],['B',60,80,40,20],['C',40,60,20,80]],description:'Monthly demand ranges from 20 to 80 units across districts A, B, and C. Each cell displays its value.',draw:()=>text(65,23,'Demand (units)')+['Jan','Feb','Mar','Apr'].map((m,i)=>text(135+i*88,54,m,'middle')).join('')+[[20,40,80,60],[60,80,40,20],[40,60,20,80]].map((row,i)=>text(51,99+i*55,['A','B','C'][i])+row.map((v,j)=>`<rect x="${96+j*88}" y="${68+i*55}" width="80" height="47" fill="${navy}" opacity="${v/100}"/><text x="${136+j*88}" y="${99+i*55}" text-anchor="middle" style="fill:${v>=60?'var(--graph-on-primary)':'var(--graph-ink,#001D41)'}">${v}</text>`).join('')).join('')},
    {id:'stacked',name:'Stacked bar',group:'composition',purpose:'Compare totals and the components that make them.',rule:'Stack only mutually exclusive, additive values with the same unit.',headers:['Programme','Connected','Planned'],rows:[['A',60,40],['B',40,30]],description:'Programme A has 60 connected sites and 40 planned; B has 40 connected and 30 planned. Totals are 100 and 70.',draw:()=>line(65,90,65,220)+line(65,220,445,220)+text(65,249,'0','middle')+text(445,249,'100','middle')+text(255,277,'Sites','middle')+text(65,68,'Programme')+text(38,116,'A')+text(38,166,'B')+rect(65,90,228,38)+rect(293,90,152,38,sea)+rect(65,140,152,38)+rect(217,140,114,38,sea)+text(179,118,'60','middle').replace('<text ','<text style="fill:var(--graph-on-primary)" ')+text(369,118,'40','middle').replace('<text ','<text style="fill:var(--graph-on-secondary)" ')+text(141,168,'40','middle').replace('<text ','<text style="fill:var(--graph-on-primary)" ')+text(274,168,'30','middle').replace('<text ','<text style="fill:var(--graph-on-secondary)" ')+rect(88,13,18,18)+text(116,30,'Connected')+rect(295,13,18,18,sea)+text(323,30,'Planned')},
    {id:'pie',name:'Pie chart',group:'composition',purpose:'Show how a few categories make up one whole.',rule:'Use mutually exclusive categories that total 100%. Label each share and avoid 3D effects.',headers:['Use','Share (%)'],rows:[['Supply',50],['Treatment',30],['Monitoring',20]],description:'An illustrative budget allocates 50% to supply, 30% to treatment, and 20% to monitoring. The three slices total 100%.',draw:()=>path('M145 145 L145 45 A100 100 0 0 1 145 245 Z',navy,'none',0)+path('M145 145 L145 245 A100 100 0 0 1 49.894 114.098 Z',sea,'none',0)+path('M145 145 L49.894 114.098 A100 100 0 0 1 145 45 Z','var(--graph-tertiary)','none',0)+dot(278,76,8,navy)+text(298,83,'Supply 50%')+dot(278,142,8,sea)+text(298,149,'Treatment 30%')+dot(278,208,8,'var(--graph-tertiary)')+text(298,215,'Monitoring 20%')},
    {id:'table',name:'Table with in-cell bars',group:'compare',purpose:'Combine exact values with a quick visual comparison.',rule:'Keep units visible, align numbers, and let users access the values as text.',headers:['District','Coverage (%)'],rows:[['North',80],['Central',60],['South',40]],description:'North has 80% coverage, Central 60%, and South 40%. In-cell bars share a zero baseline.',draw:()=>text(25,45,'District')+text(455,45,'Coverage (%)','end')+['North','Central','South'].map((s,i)=>text(25,104+i*60,s)+rect(190,83+i*60,[184,138,92][i],26)+text(455,105+i*60,[80,60,40][i]+'%','end')+line(25,124+i*60,455,124+i*60)).join('')}
  ];
  const escape = s => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const gallery = root.querySelector('.bgl-data-gallery');
  gallery.innerHTML = samples.map(s=>`<article class="data-example" data-family="${s.group}"><h3>${s.name}</h3><p class="data-purpose">${s.purpose}</p><figure class="data-art"><svg role="img" aria-labelledby="data-${s.id}-title data-${s.id}-desc" viewBox="0 0 480 290"><title id="data-${s.id}-title">${s.name} — illustrative data</title><desc id="data-${s.id}-desc">${s.description}</desc>${s.draw()}</svg></figure><p class="data-rule">${s.rule}</p><details><summary>View example values${s.id==='box'?' and conventions':''}</summary>${s.id==='box'?'<p>20 observations per district; whiskers show minimum and maximum. Summary values are illustrative.</p>':''}<table><caption>Illustrative data · ${s.name}</caption><thead><tr>${s.headers.map(h=>`<th scope="col">${escape(h)}</th>`).join('')}</tr></thead><tbody>${s.rows.map(row=>`<tr>${row.map((v,i)=>i===0?`<th scope="row">${escape(v)}</th>`:`<td>${escape(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></details></article>`).join('');

  const colorWindow = root.querySelector('.bgl-data-color-window');
  const palettes = {
    navy: ['var(--brand-ink)','var(--brand-sec-1)','var(--brand-sec-3)','#FFFFFF','var(--brand-ink)'],
    blue: ['var(--brand-sec-3)','var(--brand-sec-1)','var(--brand-ink)','#000000','var(--brand-ink)'],
    coral: ['var(--brand-sec-2)','var(--brand-sec-1)','var(--brand-ink)','var(--brand-ink)','var(--brand-ink)'],
    sea: ['var(--brand-sec-1)','var(--brand-sec-3)','var(--brand-ink)','var(--brand-ink)','#000000'],
    yellow: ['var(--brand-accent)','var(--brand-sec-1)','var(--brand-ink)','var(--brand-ink)','var(--brand-ink)']
  };
  const backgrounds={white:'#FFFFFF',mist:'var(--brand-mist)',navy:'var(--brand-ink)',yellow:'var(--brand-accent)'};
  let paletteKey='navy',backgroundKey='mist';
  function applyGraphColors(){
    const dark=backgroundKey==='navy',palette=[...palettes[paletteKey]];
    if(dark){
      if(palette[0]==='var(--brand-ink)'){palette[0]='#FFFFFF';palette[3]='var(--brand-ink)';}
      if(palette[2]==='var(--brand-ink)')palette[2]='#FFFFFF';
    }
    ['--graph-primary','--graph-secondary','--graph-tertiary','--graph-on-primary','--graph-on-secondary'].forEach((key,i)=>root.style.setProperty(key,palette[i]));
    root.style.setProperty('--graph-bg',backgrounds[backgroundKey]);
    root.style.setProperty('--graph-ink',dark?'#FFFFFF':'var(--brand-ink)');
    root.style.setProperty('--graph-grid',dark?'#ffffff66':'color-mix(in srgb,var(--brand-ink) 20%,transparent)');
  }
  root.querySelectorAll('[data-graph-palette]').forEach(button=>button.addEventListener('click',()=>{
    paletteKey=button.dataset.graphPalette;applyGraphColors();
    root.querySelectorAll('[data-graph-palette]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
  }));
  root.querySelectorAll('[data-graph-background]').forEach(button=>button.addEventListener('click',()=>{
    backgroundKey=button.dataset.graphBackground;applyGraphColors();
    root.querySelectorAll('[data-graph-background]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
  }));
  applyGraphColors();
  function positionColorBlob(){
    const rect=root.getBoundingClientRect(),heading=root.querySelector('.bgl-chapter-stripe-window').getBoundingClientRect();
    const height=colorWindow.offsetHeight,top=Math.max(104,document.getElementById('overview').getBoundingClientRect().bottom+16);
    root.style.setProperty('--data-controls-space',(height+24)+'px');
    const start=(innerWidth<=1100?heading.bottom+12:heading.top)-rect.top-32;
    const end=gallery.offsetTop+gallery.offsetHeight-height;
    colorWindow.style.setProperty('--data-color-offset',Math.max(start,Math.min(end,top-rect.top))+'px');
    colorWindow.classList.toggle('is-emerged',rect.top+start<innerHeight-24&&rect.top+end>top-height);
  }
  let followFrame=0;
  window.addEventListener('scroll',()=>{if(!followFrame)followFrame=requestAnimationFrame(()=>{followFrame=0;positionColorBlob();});},{passive:true});
  window.addEventListener('resize',positionColorBlob);
  window.addEventListener('load',positionColorBlob);
  document.fonts.ready.then(positionColorBlob);
  new ResizeObserver(positionColorBlob).observe(root);
  positionColorBlob();
  const buttons = [...root.querySelectorAll('[data-data-filter]')];
  buttons.forEach(button=>button.addEventListener('click',()=>{
    const family = button.dataset.dataFilter;
    buttons.forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
    let visible = 0;
    gallery.querySelectorAll('.data-example').forEach(card=>{card.hidden=family!=='all'&&card.dataset.family!==family;if(!card.hidden)visible++;});
    root.querySelector('.bgl-data-count').textContent=`${visible} ${visible===1?'example':'examples'} · Illustrative data, not measured outcomes`;
  }));
})();


// Sidebar location marker: follows the section currently under the reading line.
(()=>{const nav=document.querySelector('aside nav');if(!nav)return;const links=[...nav.querySelectorAll('a[href^="#"]')];const targets=links.map(a=>document.getElementById(a.getAttribute('href').slice(1)));const marker=document.createElement('span');marker.className='nav-marker';marker.setAttribute('aria-hidden','true');nav.prepend(marker);let current=null,frame=0;
function update(){frame=0;const headerBottom=stickyHeader.getBoundingClientRect().bottom,line=headerBottom+(innerHeight-headerBottom)*.35;let index=0;targets.forEach((target,i)=>{if(i&&target&&target.getBoundingClientRect().top<=line)index=i;});if(scrollY>0&&innerHeight+scrollY>=document.documentElement.scrollHeight-2)index=targets.length-1;const link=links[index];if(link!==current){if(current){current.classList.remove('is-current');current.removeAttribute('aria-current');}current=link;current.classList.add('is-current');current.setAttribute('aria-current','location');}marker.style.setProperty('--marker-y',(current.offsetTop+current.offsetHeight/2-6)+'px');}
const queue=()=>{if(!frame)frame=requestAnimationFrame(update);};addEventListener('scroll',queue,{passive:true});addEventListener('resize',queue);addEventListener('load',queue);document.fonts.ready.then(queue);update();requestAnimationFrame(()=>requestAnimationFrame(()=>marker.classList.add('is-ready')));})();
