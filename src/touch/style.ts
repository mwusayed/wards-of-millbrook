// How the touch controls and the phone's own arrangement of the HUD look. `body.touch` is set while touch controls are shown;
// `upright` while the page is taller than wide; `small` on a phone; `lefty` for the left hand.
export const CSS = `
.safeprobe{position:fixed;visibility:hidden;pointer-events:none;width:0;height:0;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)}
#touch{position:fixed;inset:0;z-index:6;display:none;touch-action:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent;--ta:.8}
body.touch #touch.on{display:block}
body.titling #touch,body.touch:has(.modal-wrap) #touch:not(.arranging){display:none!important}
.tpad{position:absolute;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:0;margin:0;padding:0;border-radius:50%;border:1.5px solid rgba(243,230,196,.55);background:rgba(24,18,11,.5);color:#f6ead0;opacity:var(--ta);font:600 10.5px/1.1 "Alegreya Sans",system-ui,sans-serif;text-shadow:0 1px 2px #000;touch-action:none;cursor:pointer;transition:opacity .15s,background .08s,transform .08s;-webkit-appearance:none}
.tpad::after{content:"";position:absolute;inset:-5px;border-radius:inherit}
.tpad .ti{display:flex;filter:drop-shadow(0 1px 1px rgba(0,0,0,.9));pointer-events:none}.tpad .tl{pointer-events:none;white-space:nowrap;max-width:100%;overflow:hidden}
.tpad.down{background:rgba(233,182,92,.62);border-color:#ffe6a8;opacity:1;transform:scale(1.07);box-shadow:0 0 18px rgba(255,214,130,.65)}
.tpad.lit{border-color:#f3cf7a;background:rgba(88,62,20,.72);opacity:1}.tpad.weak{opacity:calc(var(--ta)*.55)}.tpad.busy .ti{animation:tspin .9s linear infinite}.tpad.gone{display:none}
@keyframes tglow{50%{box-shadow:0 0 0 4px rgba(233,182,92,.45)}}.tpad.going{animation:tglow 1.8s ease-in-out infinite}
@keyframes tspin{to{transform:rotate(360deg)}}
.t-attack{border-width:2px;background:rgba(74,26,16,.55);font-size:12px}.t-use{font-size:12px}
.t-menu,.t-more,.t-pack,.t-journal,.t-map,.t-auto,.tsq{border-radius:10px}
.t-menu .tl,.t-more .tl,.t-pack .tl,.t-journal .tl,.t-map .tl,.t-auto .tl{display:none}
body.nolabels #touch .tpad:not(.tsq):not(.tr):not(.t-wheel) .tl{display:none}
.tstick{position:absolute;left:0;top:0;border-radius:50%;border:2px solid rgba(243,230,196,.4);background:radial-gradient(circle,rgba(24,18,11,.18),rgba(24,18,11,.42));opacity:calc(var(--ta)*.5);pointer-events:none;transition:opacity .15s}
.tstick.live{opacity:var(--ta)}.tstick.run{border-color:#f3cf7a}
.tnub{position:absolute;left:50%;top:50%;width:44%;height:44%;margin:-22%;border-radius:50%;background:rgba(243,230,196,.7);box-shadow:0 1px 6px rgba(0,0,0,.6)}.tstick.run .tnub{background:#f3cf7a}
.tkeep{position:absolute;left:50%;top:-78%;width:38px;height:38px;margin-left:-19px;border-radius:50%;border:1.5px dashed rgba(243,230,196,.7);color:#f6ead0;background:rgba(24,18,11,.5);display:none;align-items:center;justify-content:center}.tstick.keep .tkeep{display:flex}.tstick.kept .tkeep{background:#e9b65c;color:#1b1208;border-style:solid}
.tdrawer{position:absolute;display:none;grid-template-columns:repeat(4,62px);gap:8px;padding:10px;border-radius:12px;background:rgba(20,16,12,.93);border:1px solid rgba(232,190,110,.5);top:calc(var(--st,0px) + 52px);right:calc(var(--sr,0px) + 6px);z-index:3}
body.lefty .tdrawer{right:auto;left:calc(var(--sl,0px) + 6px)}.tdrawer.open{display:grid}
.tdrawer .tpad{position:relative;width:62px;height:58px;opacity:1;font-size:11.5px}.tdrawer .tl{white-space:normal;text-align:center;line-height:1}
.tring{position:absolute;inset:0;pointer-events:none;z-index:4}.tring .tpad{pointer-events:auto;opacity:1;background:rgba(24,18,11,.92)}.tring .tr.sel{border-color:#ffd27a;box-shadow:0 0 0 2px #ffd27a inset}.tring .tr.off{color:#b9ad94}.tring .tr.locked{border-style:dashed;opacity:.7}.tring .tr.over{background:#6a4d1e;border-color:#ffe6a8;transform:scale(1.1)}.tring .tl{white-space:normal;text-align:center;line-height:1;overflow:visible}
/* while the ring is open it has the thumb's side to itself */
body.tringing #feed,body.tringing #lghint,body.tringing #prompt{visibility:hidden}
.tmid{position:absolute;transform:translate(-50%,-50%);width:72px;text-align:center;font:600 12px/1.15 "Alegreya Sans",system-ui,sans-serif;color:#f6ead0;text-shadow:0 1px 2px #000,0 0 6px #000;white-space:pre-line}
#touch.ringing>.tpad:not(.t-wheel){opacity:.18}#touch.ringing>.t-wheel .ti,#touch.ringing>.t-wheel .tl{visibility:hidden}
#touch.botted>.tpad:not(.t-menu):not(.t-auto):not(.t-map):not(.t-journal):not(.t-pack):not(.t-more),#touch.botted .tstick{opacity:.28}
/* moving the buttons: the HUD steps aside, the bar stands where no button does (above the stick; upright, under the top row), and a button is always over it, so it can always be taken hold of */
body.tarranging .hud{visibility:hidden!important}.arranging>.tpad{z-index:2}.arranging .tturn{display:none!important}
.tarrange{position:absolute;display:none;z-index:1;left:calc(var(--sl,0px) + 10px);top:calc(var(--st,0px) + 10px);width:max-content;max-width:calc(50vw - var(--sl,0px) - 30px);padding:12px 16px;gap:8px;flex-wrap:wrap;align-items:center;justify-content:center;background:rgba(20,16,12,.94);border:1px solid #e9b65c;border-radius:10px;color:#f6ead0;font:600 15px system-ui}.arranging .tarrange{display:flex}
.arranging .tpad{opacity:1!important;border-style:dashed}.arranging .t-menu,.arranging .t-more,.arranging .t-pack,.arranging .t-journal,.arranging .t-map,.arranging .t-auto{opacity:.25!important;pointer-events:none}.tarrange b{flex-basis:100%;text-align:center}.tarrange .btn{min-height:44px;font-size:15px;padding:9px 14px;margin:0}
body.lefty .tarrange{left:auto;right:calc(var(--sr,0px) + 10px);max-width:calc(50vw - var(--sr,0px) - 30px)}body.upright .tarrange{left:50%;right:auto;transform:translateX(-50%);top:calc(var(--st,0px) + 62px);max-width:calc(100vw - 24px)}
.tturn{position:absolute;display:none;left:50%;top:44%;transform:translateX(-50%);padding:9px 14px;border-radius:20px;border:1px solid rgba(232,190,110,.6);background:rgba(20,16,12,.92);color:#f6ead0;font:600 14px system-ui;white-space:nowrap}.tturn.open{display:block}body.upright .tturn{top:auto;bottom:calc(var(--sb,0px) + min(40vh,304px) + 52px)}

/* ───────────── the HUD, for thumbs: status up top, nothing under a hand ───────────── */
body.touch #weapons,body.touch #lgbank,body.touch #log,body.touch #mode,body.touch #sync{display:none!important}
body.touch #vitals{left:calc(var(--sl,0px) + 6px);top:calc(var(--st,0px) + 6px);bottom:auto;width:186px;padding:5px 7px;transform-origin:top left;contain:layout paint}
body.touch #vitals .vbar{margin:2px 0;height:15px}body.touch #vitals .vbar span{font-size:12px;line-height:15px;white-space:nowrap;overflow:hidden}
body.touch #vitals .vbar:nth-child(4){display:none}body.touch.loaded #vitals .vbar:nth-child(4){display:block}
body.touch #needs{z-index:7;left:calc(var(--sl,0px) + 6px);top:calc(var(--vh,62px) + var(--st,0px) + 10px);width:186px;padding:4px 7px;pointer-events:auto;touch-action:manipulation;cursor:pointer}
body.touch #needs .title{display:flex;justify-content:space-between;align-items:center;margin:0;min-height:20px;font-size:12px;letter-spacing:.06em}body.touch #needs .title::after{content:"all well ▾";font:600 12px system-ui;letter-spacing:0;text-transform:none;color:var(--muted)}
body.touch #needs:has(.strained,.critical) .title::after{content:"▾"}body.touch #needs:not(.open) .title[data-more]::after{content:"+" attr(data-more) " ▾"}body.touch #needs.open .title::after{content:"▴"}body.touch #needs:not(.open) .need.later{display:none}
body.touch #needs .need{font-size:12.5px;grid-template-columns:62px 1fr 56px}body.touch #needs .need .v{font-size:12px}body.touch #needs:not(.open) .need.optimal,body.touch #needs:not(.open) .tip,body.touch #needs .tip{display:none}
body.touch #rightcol{top:calc(var(--st,0px) + 52px);right:calc(var(--sr,0px) + 6px);width:196px;gap:4px;pointer-events:none}
body.touch #clock{padding:3px 8px;background:none;border:0;text-shadow:0 1px 2px #000,0 0 5px #000}body.touch #clock .big{font-size:15px}body.touch #clock .row{display:none}body.touch #clock .row:nth-child(2){display:block;font-size:12.5px;color:var(--ink)}
body.touch #quest,body.touch #contract{display:none}
body.touch #tquest{display:block}
#tquest{display:none;left:calc(var(--sl,0px) + 6px);top:calc(var(--nh,100px) + var(--st,0px) + 4px);width:186px;padding:4px 7px;font-size:12.5px;line-height:1.25;pointer-events:none;color:var(--ink);text-shadow:0 1px 2px #000;transform-origin:top left;transform:scale(var(--hud,1))}#tquest b{display:block;color:var(--accent);font-size:12.5px}#tquest:empty{display:none!important}
#tquest span{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
body.touch #compass{background:linear-gradient(rgba(12,10,7,.3),transparent);top:calc(var(--st,0px) + 50px);width:min(300px,calc(100vw - 420px));margin-left:0;transform:translateX(-50%)}
/* what comes and goes (a boss's bar, a target, a warning, the news) is one column, so none of it can cover another: in the middle when the
   phone lies down, beside the vitals when it stands up. hud.ts measures the room (--cl, --cw) and drops the older news when there is too little (.one) */
#tcol{display:none}body.touch #tcol{display:flex;flex-direction:column;align-items:center;gap:4px;position:fixed;z-index:5;pointer-events:none;overflow:hidden;left:var(--cl,230px);width:var(--cw,300px);top:calc(var(--st,0px) + 100px);max-height:calc(100vh - var(--st,0px) - var(--sb,0px) - 100px - 84px)}
body.touch #tcol>.hud{position:static!important;transform:none!important;width:auto!important;max-width:100%;contain:none;flex:none}body.touch #tcol #warn{font-size:13px;line-height:1.25;text-align:center}body.touch #tcol #warn:empty{display:none}
body.touch #tcol #boss{width:100%!important}body.touch #boss .bname{font-size:14px}body.touch #boss .bnote:empty{display:none}body.touch #tcol #target{width:min(200px,100%)!important;font-size:13px}body.touch #tcol #boss:not([style*="none"])~#target{display:none!important}
body.touch #tcol #feed{width:100%!important;text-align:center!important}body.touch #feed p{margin:2px auto!important;font-size:14px;line-height:1.25}body.touch #tcol.one #feed p~p,body.touch #tcol.one .bnote{display:none}
body.touch #prompt{left:var(--ux,50%);top:auto;bottom:calc(var(--sb,0px) + 14px);transform:translateX(-50%);max-width:var(--uw,220px);width:max-content;white-space:normal;text-align:center;font-size:15px;line-height:1.2;padding:9px 13px;border-radius:10px;background:rgba(24,18,11,.82);border:1px solid #f3cf7a;pointer-events:auto;touch-action:none;cursor:pointer;z-index:7}body.touch #prompt:empty{display:none}body.touch #prompt kbd{display:none}
body.touch #lghint{top:auto;bottom:calc(var(--sb,0px) + 66px);left:var(--ux,50%);max-width:max(200px,var(--uw,220px));font-size:14px}
body.touch #tcol #buffs{position:fixed!important;width:auto!important}body.touch.upright #tcol #buffs{position:static!important}body.touch #buffs{left:calc(var(--sl,0px) + 200px);top:calc(var(--st,0px) + 8px);bottom:auto;font-size:12.5px;max-width:calc(100vw - 500px)}
body.touch #perf{bottom:auto;top:calc(var(--st,0px) + 190px)}
/* the left hand: everything changes sides */
body.touch.lefty #vitals,body.touch.lefty #needs,body.touch.lefty #tquest{left:auto;right:calc(var(--sr,0px) + 6px);transform-origin:top right}body.touch.lefty #rightcol{right:auto;left:calc(var(--sl,0px) + 6px);transform-origin:top left}body.touch.lefty #clock{text-align:left}body.touch.lefty #buffs{left:auto;right:calc(var(--sr,0px) + 200px)}
/* standing up: a row for the buttons, a row for the compass, then the columns */
body.touch.upright #compass{top:calc(var(--st,0px) + 50px);width:min(340px,calc(100vw - 24px))}
body.touch.upright #vitals{top:calc(var(--st,0px) + 104px);width:158px}body.touch.upright #needs{top:calc(var(--vh,62px) + var(--st,0px) + 108px);width:158px}body.touch.upright #tquest{top:calc(var(--nh,100px) + var(--st,0px) + 102px);width:158px}
body.touch.upright #rightcol{top:calc(var(--st,0px) + 102px);width:150px}
body.touch.upright #tcol{align-items:flex-end;top:calc(var(--st,0px) + 150px);max-height:min(calc(100vh - var(--st,0px) - var(--sb,0px) - 150px - min(40vh,304px) - 62px),calc(var(--ptop,400px) - var(--st,0px) - 158px))}body.touch.upright #tcol #warn{text-align:right}body.touch.upright #tcol #feed p{margin:2px 0 2px auto!important;font-size:13px}
body.touch.upright.lefty #tcol{align-items:flex-start}body.touch.upright.lefty #tcol #warn{text-align:left}body.touch.upright.lefty #tcol #feed p{margin:2px auto 2px 0!important}
body.touch.upright #buffs{position:static;width:auto;max-width:100%}
body.touch.upright #prompt{left:var(--ux);bottom:calc(var(--sb,0px) + min(40vh,304px));left:50%;max-width:86vw}body.touch.upright #lghint{left:50%;bottom:calc(var(--sb,0px) + min(40vh,304px) + 54px);max-width:88vw}

/* ───────────── panels, for fingers ───────────── */
.mx{display:none}.modal-wrap.must>.mx{display:none!important}   /* an ending is answered, not shut */
body.touch .modal-wrap{padding:calc(var(--st,0px) + 6px) calc(var(--sr,0px) + 6px) calc(var(--sb,0px) + 6px) calc(var(--sl,0px) + 6px);background:rgba(0,0,0,.62);touch-action:none}
body.touch .modal{width:min(680px,100%)!important;max-width:100%;max-height:100%;padding:14px 16px;touch-action:pan-y;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;font-size:15px;line-height:1.4}
body.touch .modal:has(.mapwrap),body.touch .modal:has(.invwrap),body.touch .modal:has(.armoury){width:min(1240px,100%)!important}
body.touch :is(.modal,.hud,#apsheet,#apstrip){-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}   /* a long press is a thumb resting, not a wish to copy */
body.touch .modal h2{padding-right:46px;font-size:20px}body.touch .modal .btn,body.touch .modal select{min-height:44px;font-size:15px;padding:9px 14px}body.touch .modal small,body.touch .modal .small,body.touch .modal .dim{font-size:13.5px}
body.touch .modal select{max-width:52%;background:#2a231a;color:var(--ink);border:1px solid #6a5a40;border-radius:6px}body.touch .modal .row2{gap:12px}
body.touch .modal summary{padding:12px 0;min-height:20px}body.touch .modal input[type=checkbox]{width:24px;height:24px;vertical-align:middle}body.touch .modal .tabs .btn{min-height:44px;padding:8px 12px;font-size:14px}
body.touch .modal > p:last-child{position:static;padding:10px 0 0;background:none}   /* the ✕ is always there, so the last row may scroll with the rest */
/* a panel with more below says so: a shade at the edge that has more, none at an end */
body.touch .modal{background:linear-gradient(#1b1712 30%,rgba(27,23,18,0)) center top/100% 36px no-repeat local,linear-gradient(rgba(27,23,18,0),#1b1712 70%) center bottom/100% 36px no-repeat local,linear-gradient(rgba(232,190,110,.28),transparent) center top/100% 10px no-repeat scroll,linear-gradient(transparent,rgba(232,190,110,.28)) center bottom/100% 10px no-repeat scroll,#1b1712}
body.touch .modal .btn{min-width:44px}body.touch .modal .row2{flex-wrap:wrap}body.touch .modal .row2>span:first-child,body.touch .modal .row2>div:first-child{flex:1 1 150px;min-width:0}body.touch .modal .row2>[style*=nowrap]{white-space:normal!important}body.touch .modal .row2>[style*=nowrap] .btn{padding:9px 8px}body.touch .modal .row2 span[style*='64px']{width:auto!important;padding:0 4px}
body.touch .modal [style*="1fr 1fr"]{grid-template-columns:repeat(auto-fit,minmax(min(100%,250px),1fr))!important}
body.touch .maphead{padding-right:48px}body.touch .maphead h2{padding-right:0}body.touch .maphead .tabs{flex-wrap:wrap}
body.touch .gun .tag{font-size:12.5px}body.touch .tile .n{font-size:12.5px}body.touch .igrid{grid-template-columns:repeat(10,minmax(0,1fr))!important;grid-auto-rows:44px}body.touch .igrid .tile,body.touch .igrid .cell{min-width:0}body.touch .tile .ic{font-size:min(22px,5.4vw)}
body.touch .mx{display:flex;position:absolute;z-index:2;width:44px;height:44px;align-items:center;justify-content:center;border-radius:50%;border:1px solid #8a7650;background:#2a2118;color:#f6ead0;font:700 18px system-ui;cursor:pointer;top:calc(var(--st,0px) + 10px);right:max(calc(var(--sr,0px) + 10px),calc(50% - 334px))}
body.touch .modal-wrap:has(.mapwrap,.invwrap,.armoury) .mx{right:calc(var(--sr,0px) + 10px)}
body.touch .modal-wrap{align-items:flex-start}body.touch.small .mapwrap,body.touch.small .invwrap{gap:10px}
body.touch.upright .mapwrap,body.touch.upright .invwrap{grid-template-columns:minmax(0,1fr)}body.touch.upright .mapside{height:auto!important}
body.touch.small:not(.upright) .invwrap{grid-template-columns:minmax(0,1fr) minmax(0,212px);grid-template-areas:'mid see' 'mid arms'}body.touch.small:not(.upright) .invmid{grid-area:mid}body.touch.small:not(.upright) .invcol{grid-area:arms}body.touch.small:not(.upright) .invcol.detail{grid-area:see}body.touch.small .invmid .tabs .btn{padding:6px 8px;font-size:13px;margin:0}body.touch.small .detail .big{font-size:30px;float:left;margin-right:10px}body.touch.upright .invcol.detail{order:-1}body.touch.upright .invmid{order:-2}body.touch.small:not(.upright) .mapwrap{grid-template-columns:minmax(0,1fr) 230px}
body.touch .invwrap>*{min-width:0}body.touch .igrid{max-width:100%}body.touch .accts{grid-template-columns:1fr 1fr}body.touch.upright .accts{grid-template-columns:1fr}body.touch .modal .accts select{max-width:100%}body.touch.upright .modal .row2:has(>select){flex-wrap:wrap}body.touch.upright .modal .row2:has(>select)>span{flex:1 1 44%;min-width:0}body.touch.upright .modal .row2>select{max-width:100%;margin-left:auto}body.touch.upright .controls{grid-template-columns:1fr}
/* the title */
body.touch #intro .tside{padding:calc(var(--st,0px) + 3vh) 0 calc(var(--sb,0px) + 8px) calc(var(--sl,0px) + 5vw);touch-action:pan-y;overscroll-behavior:contain}body.touch #intro .tbtn{min-height:44px}body.touch.small:not(.upright) #intro h1{font-size:34px;margin-bottom:8px}body.touch.small:not(.upright) #intro h1 span{display:inline}body.touch.small:not(.upright) #intro h1 small{display:inline;margin:0 8px}body.touch.small:not(.upright) #intro .kicker{display:none}body.touch.small:not(.upright) #intro .tmenu{display:grid;grid-template-columns:1fr 1fr;max-width:none}body.touch.small:not(.upright) #intro .tside{width:min(560px,96vw)}
body.touch.small #intro .tnews{display:none}
/* larger text in panels (the map and the pack fit themselves to the screen) */
.modal:not(:has(.mapwrap)):not(:has(.invwrap)){zoom:var(--txt,1)}
/* clearer edges for anyone who asked for them */
body.contrast .panel,body.contrast #feed p,body.contrast #prompt{background:rgba(8,6,4,.94)!important;border-color:#f6ead0!important}body.contrast .tpad{background:rgba(8,6,4,.86);border-color:#fff;border-width:2.5px;opacity:1}body.contrast .tstick{border-color:#fff;opacity:1}body.contrast{--muted:#e4dac2;--line:#f6ead0}
body.contrast #cross:before,body.contrast #cross:after{background:#fff;box-shadow:0 0 0 1.5px #000}body.contrast #compass{background:rgba(8,6,4,.85)}
@media (prefers-reduced-motion:reduce){.tpad,.tstick{transition:none}.tpad.busy .ti,.tpad.going{animation:none}#intro{animation:none}}
`;
