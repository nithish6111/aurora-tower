#!/bin/bash
# Captures every moment of the film into shots/ at desktop (1440x900) and mobile (390x844).
# Needs the preview running: npm run preview (port 5290). Usage: scripts/shots.sh [desk|mob]
# Positions are in story units (see stage.js): push-in 0.04-0.20, facade, B 0.29-0.46, rooms 0.53-0.66, beats every 0.11.
set -e
B=md-browser
URL=${URL:-http://localhost:5290/}
OUT=$(cd "$(dirname "$0")/.." && pwd)/shots
mode=${1:-desk}
at() { $B eval "(()=>{const s=document.querySelector('#story');const p=Math.min(1,$1/Number(s.dataset.span));scrollTo(0,s.offsetTop+p*(s.offsetHeight-innerHeight));return 1})()" >/dev/null; $B wait ${2:-2600} >/dev/null; }
shot() { $B screenshot "$OUT/$mode-$1.png" >/dev/null; echo "$mode-$1"; }
clickjs() { $B eval "document.querySelector('$1').click()" >/dev/null; $B wait ${2:-2000} >/dev/null; }
center() { $B eval "(()=>{const r=document.querySelector('$1').getBoundingClientRect();return Math.round(r.x+r.width/2)+' '+Math.round(r.y+r.height/2)})()" | grep -oE '[0-9]+ [0-9]+' | head -1; }

if [ "$mode" = mob ]; then $B set viewport 390 844 3 >/dev/null; else $B set viewport 1440 900 2 >/dev/null; fi
$B open "$URL" >/dev/null; $B wait 3500 >/dev/null
shot 01-hero
# Floors are SVG polygons: hover three of them (desktop) or tap (mobile), then hover one mid push-in.
hover() { if [ "$mode" = mob ]; then $B eval "document.querySelector('.floor[data-n=\"$1\"]').dispatchEvent(new MouseEvent('click',{bubbles:true}))" >/dev/null; $B wait 900 >/dev/null
  else read x y < <(center ".floor[data-n=\"$1\"]"); $B mouse move $x $y >/dev/null; $B wait 900 >/dev/null; fi; }
hover 5; shot 02a-hero-floor-05
hover 17; shot 02b-hero-floor-17
hover 24; shot 02c-hero-floor-24
$B mouse move 5 5 >/dev/null || true
$B eval "document.body.click()" >/dev/null
at 0.10; hover 12; shot 03a-push-in-floor-12
$B mouse move 5 5 >/dev/null || true; $B eval "document.body.click()" >/dev/null
at 0.155; shot 03-push-in
at 0.245; shot 04-facade
at 0.40; shot 05-window
at 0.475; shot 06-handoff
at 0.58 3200; shot 07-cutaway-city
clickjs '[data-pick="suite"]' 2600; shot 08-cutaway-suite
clickjs '.cut__room[data-room="suite"] .spot[data-view="bed"]' 650; shot 09-zoom-into-room
$B wait 3000 >/dev/null; shot 10-view-suite-bedroom
clickjs '.viewer [role="tab"][data-i="0"]' 2800; shot 11-view-living
clickjs '.viewer [role="tab"][data-i="2"]' 2800; shot 12-view-bath
clickjs '.viewer [data-close]' 2200; shot 13-back-to-plan
clickjs '[data-pick="city"]' 2400
clickjs '.cut__room[data-room="city"] .spot[data-view="bath"]' 3600; shot 14-view-city-bath
clickjs '.viewer [role="tab"][data-i="0"]' 2800; shot 15-view-city-bed
clickjs '.viewer [data-close]' 2200
at 0.71; shot 16-lobby
at 0.82; shot 17-dining
at 0.98 3200; shot 18-reserve
clickjs '[data-month="1"]' 400
$B eval "(()=>{const d=[...document.querySelectorAll('.day:not([disabled])')];d[8].click();const e=[...document.querySelectorAll('.day:not([disabled])')];const i=e.findIndex(b=>b.classList.contains('is-edge'));e[i+3].click();return 1})()" >/dev/null
$B wait 600 >/dev/null
[ "$mode" = mob ] && $B eval "document.querySelector('.sheet').scrollTop=9999" >/dev/null && $B wait 800 >/dev/null
shot 19-reserve-dates
clickjs '.booking__go' 1800; shot 20-confirmed
