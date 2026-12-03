/* PRÉVIA 4: injeta a arte de fundo (linhas finas e círculos) atrás do conteúdo. */
(function(){
  var a=document.createElement('div');a.className='t3-arte';a.setAttribute('aria-hidden','true');
  a.innerHTML='<div class="glow g1"></div><div class="glow g2"></div>'+
  '<svg viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice">'+
  '<g class="gira"><circle cx="1260" cy="170" r="210"/><circle cx="1260" cy="170" r="150" stroke-dasharray="3 7"/><circle cx="1260" cy="170" r="90"/><path d="M1050 170H1470M1260-40V380"/></g>'+
  '<g class="gira gira2"><circle cx="120" cy="760" r="230"/><circle cx="120" cy="760" r="160" stroke-dasharray="2 8"/><path d="M-110 760H350M120 530V990"/></g>'+
  '<path class="traco" d="M0 560C240 470 420 700 680 610S1100 420 1440 520"/>'+
  '<path class="traco" d="M0 600C240 510 420 740 680 650S1100 460 1440 560" style="opacity:.6"/>'+
  '<g class="flutua"><circle cx="50" cy="430" r="30"/><circle cx="50" cy="430" r="5" fill="currentColor"/></g>'+
  '<path d="M0 300H220M1220 760H1440" stroke-dasharray="1 6"/>'+
  '</svg>';
  document.body.insertBefore(a,document.body.firstChild);
  var h=document.documentElement;
})();
