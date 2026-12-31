'use strict';
/* 4.1.8 : UNE seule source clair/sombre. Avant, searchee-theme et
   reglages.theme se désynchronisaient : sombre choisi, puis un
   enregistrement de paramètres (ancien clair) ou le sombre auto
   réécrivait clair en changeant de page (messagerie). */
(function(){
  function lireReglages(){try{return JSON.parse(localStorage.getItem('searchee-reglages')||'{}')}catch(e){return{}}}
  function poser(theme,manuel){
    theme=theme==='clair'?'clair':'sombre';
    document.documentElement.dataset.theme=theme;
    try{
      localStorage.setItem('searchee-theme',theme);
      var r=lireReglages(); if(r.theme!==theme){r.theme=theme;localStorage.setItem('searchee-reglages',JSON.stringify(r));}
      if(manuel){ /* choix manuel = le sombre auto ne réécrase plus */
        var x={}; try{x=JSON.parse(localStorage.getItem('searchee-extras')||'{}')}catch(e){}
        if(x.sombreAuto){x.sombreAuto=false;localStorage.setItem('searchee-extras',JSON.stringify(x));}
      }
    }catch(e){}
    return theme;
  }
  window.SearcheeTheme={poser:poser,
    lire:function(){return document.documentElement.dataset.theme==='clair'?'clair':'sombre'},
    basculer:function(){return poser(window.SearcheeTheme.lire()==='clair'?'sombre':'clair',true)}};
  try{
    var t=localStorage.getItem('searchee-theme');
    if(t!=='clair'&&t!=='sombre') t=lireReglages().theme;
    poser(t==='clair'?'clair':'sombre',false);
    var page=location.pathname||'';
    var mode=new URLSearchParams(location.search).get('mode');
    document.documentElement.dataset.mode=
      (mode==='neuf'&&!/annonces-du-jour|remplir/.test(page))?'neuf':'occasion';
  }catch(e){document.documentElement.dataset.theme='sombre';document.documentElement.dataset.mode='occasion';}
})();
