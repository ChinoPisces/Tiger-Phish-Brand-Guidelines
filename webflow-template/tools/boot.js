(function(){var d={};document.querySelectorAll('[data-brand-source]').forEach(function(e){d[e.getAttribute('data-brand-source')]=(e.textContent||'').trim()});
var r=document.documentElement.style,m={'ink-color':'--brand-ink','accent-color':'--brand-accent','secondary-1-color':'--brand-sec-1','secondary-2-color':'--brand-sec-2','secondary-3-color':'--brand-sec-3','mist-color':'--brand-mist'};
for(var k in m){if(d[k])r.setProperty(m[k],d[k]);}
function f(n){return '"'+n.replace(/"/g,'')+'",Arial,Helvetica,sans-serif';}
if(d['heading-font'])r.setProperty('--brand-font-head',f(d['heading-font']));
if(d['body-font'])r.setProperty('--brand-font-body',f(d['body-font']));
var fam=[d['heading-font'],d['body-font']].filter(function(x,i,a){return x&&a.indexOf(x)===i}).map(function(n){return 'family='+encodeURIComponent(n).replace(/%20/g,'+')+':wght@400;500;700'});
if(fam.length){var l=document.createElement('link');l.rel='stylesheet';l.href='https://fonts.googleapis.com/css2?'+fam.join('&')+'&display=swap';document.head.appendChild(l);}
if(d.name)document.title=d.name+' — Brand Guidelines';})();
