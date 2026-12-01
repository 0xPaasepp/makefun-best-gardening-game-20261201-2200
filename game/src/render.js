// Drawing only: the garden's state and the current screen in, pixels out.
// The 1280x720 field is scaled to fit the window and centred, the margin
// filled with the backdrop colour. Flat shapes and canvas text; plants are
// drawn as vector shapes, one per crop, recognisable at every stage, and the
// beds stay the hero of the frame.
import {
  BEDS, BOTTOMBAR, CALENDAR, CAN_CAPACITY, CROPS, END_DAY, FIELD, FONT,
  HAND, HARVEST_ROW, PALETTE, POND, SEASON_DAYS, SEASON_GOAL, SEED_ROW,
  SELL, SIDEBAR, TOPBAR, WEATHER,
} from './config.js';
import {
  calendarRect, endDayRect, handRect, harvestRowsTop, inRect, plotAt,
  plotRect, pondRect, seedBuyRect, seedPacketAt, seedPacketRect, sellRect,
} from './garden.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 640, line: 32 };

function roundRect(context, x, y, width, height, radius) {
  context.beginPath();
  context.moveTo(x + radius, y);
  context.arcTo(x + width, y, x + width, y + height, radius);
  context.arcTo(x + width, y + height, x, y + height, radius);
  context.arcTo(x, y + height, x, y, radius);
  context.arcTo(x, y, x + width, y, radius);
  context.closePath();
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function toLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (clientX - rect.left - view.x / (window.devicePixelRatio || 1)) / (view.scale / (window.devicePixelRatio || 1)),
      y: (clientY - rect.top - view.y / (window.devicePixelRatio || 1)) / (view.scale / (window.devicePixelRatio || 1)),
    };
  }

  function text(value, x, y, size, color, align = 'left', weight = '') {
    const key = `${weight}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ? `${weight} ` : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'top';
    context.fillText(value, x, y);
  }

  function drawCan(x, y, size, water, tilt) {
    context.save();
    context.translate(x, y);
    context.rotate(tilt);
    // Spout.
    context.strokeStyle = '#5b7a8c';
    context.lineWidth = size * 0.09;
    context.beginPath();
    context.moveTo(size * 0.42, -size * 0.1);
    context.lineTo(size * 0.85, -size * 0.42);
    context.stroke();
    // Rose head.
    context.fillStyle = '#5b7a8c';
    context.beginPath();
    context.arc(size * 0.88, -size * 0.46, size * 0.12, 0, Math.PI * 2);
    context.fill();
    // Body.
    context.fillStyle = '#7fb069';
    roundRect(context, -size * 0.5, -size * 0.42, size, size * 0.84, size * 0.14);
    context.fill();
    // Water level inside the body.
    if (water > 0) {
      context.fillStyle = '#4fc3f7';
      const level = water / CAN_CAPACITY;
      const h = size * 0.7 * level;
      context.fillRect(-size * 0.4, size * 0.32 - h, size * 0.8, h);
    }
    // Handle.
    context.strokeStyle = '#5b7a8c';
    context.lineWidth = size * 0.08;
    context.beginPath();
    context.arc(-size * 0.5, 0, size * 0.3, Math.PI * 0.5, Math.PI * 1.5);
    context.stroke();
    context.restore();
  }

  function drawPlant(crop, stage, cx, baseY, size, sway) {
    const s = size;
    context.save();
    context.translate(cx, baseY);
    context.rotate(sway);
    const leaf = crop.leaf;
    const fruit = crop.fruit;
    if (stage === 0) {
      // Seeds: three dots in the soil.
      context.fillStyle = '#e8dcc0';
      for (const dx of [-s * 0.22, 0, s * 0.22]) {
        context.beginPath();
        context.arc(dx, -s * 0.04, s * 0.05, 0, Math.PI * 2);
        context.fill();
      }
      context.restore();
      return;
    }
    if (stage === 1) {
      // Sprout: two tiny leaves, the same for every crop.
      context.fillStyle = leaf;
      context.beginPath();
      context.ellipse(-s * 0.1, -s * 0.16, s * 0.12, s * 0.06, -0.5, 0, Math.PI * 2);
      context.fill();
      context.beginPath();
      context.ellipse(s * 0.1, -s * 0.16, s * 0.12, s * 0.06, 0.5, 0, Math.PI * 2);
      context.fill();
      context.restore();
      return;
    }
    if (crop.shape === 'rosette') {
      const r = s * (0.22 + 0.1 * stage);
      context.fillStyle = leaf;
      for (let petal = 0; petal < 6; petal += 1) {
        const a = (petal / 6) * Math.PI * 2;
        context.beginPath();
        context.ellipse(Math.cos(a) * r * 0.55, -r * 0.4 + Math.sin(a) * r * 0.3, r * 0.42, r * 0.26, a, 0, Math.PI * 2);
        context.fill();
      }
      context.fillStyle = fruit;
      context.beginPath();
      context.arc(0, -r * 0.4, r * 0.42, 0, Math.PI * 2);
      context.fill();
    } else if (crop.shape === 'root') {
      context.strokeStyle = leaf;
      context.lineWidth = s * 0.07;
      for (const dx of [-s * 0.14, 0, s * 0.14]) {
        context.beginPath();
        context.moveTo(dx, -s * 0.1);
        context.quadraticCurveTo(dx * 1.6, -s * 0.42, dx * 2, -s * (0.5 + 0.06 * stage));
        context.stroke();
      }
      if (stage >= 2) {
        context.fillStyle = fruit;
        context.beginPath();
        context.moveTo(-s * 0.16, -s * 0.08);
        context.lineTo(s * 0.16, -s * 0.08);
        context.lineTo(0, s * (0.1 + 0.08 * stage));
        context.closePath();
        context.fill();
      }
    } else if (crop.shape === 'vine') {
      context.strokeStyle = leaf;
      context.lineWidth = s * 0.07;
      context.beginPath();
      context.moveTo(0, 0);
      context.quadraticCurveTo(-s * 0.2, -s * 0.4, -s * 0.08, -s * (0.55 + 0.08 * stage));
      context.stroke();
      context.beginPath();
      context.moveTo(0, -s * 0.2);
      context.quadraticCurveTo(s * 0.22, -s * 0.5, s * 0.1, -s * (0.6 + 0.08 * stage));
      context.stroke();
      const fruits = stage >= 4 ? 3 : stage >= 3 ? 2 : stage >= 2 ? 1 : 0;
      context.fillStyle = fruit;
      const spots = [[-s * 0.14, -s * 0.42], [s * 0.16, -s * 0.5], [0, -s * 0.3]];
      for (let i = 0; i < fruits; i += 1) {
        context.beginPath();
        context.arc(spots[i][0], spots[i][1], s * (0.11 + 0.03 * stage), 0, Math.PI * 2);
        context.fill();
      }
    } else if (crop.shape === 'tall') {
      const h = s * (0.5 + 0.22 * stage);
      context.strokeStyle = leaf;
      context.lineWidth = s * 0.07;
      context.beginPath();
      context.moveTo(0, 0);
      context.lineTo(0, -h);
      context.stroke();
      context.fillStyle = leaf;
      context.beginPath();
      context.ellipse(-s * 0.16, -h * 0.45, s * 0.18, s * 0.09, -0.5, 0, Math.PI * 2);
      context.fill();
      context.beginPath();
      context.ellipse(s * 0.16, -h * 0.6, s * 0.18, s * 0.09, 0.5, 0, Math.PI * 2);
      context.fill();
      // Flower head.
      context.fillStyle = fruit;
      for (let petal = 0; petal < 8; petal += 1) {
        const a = (petal / 8) * Math.PI * 2;
        context.beginPath();
        context.ellipse(Math.cos(a) * s * 0.2, -h + Math.sin(a) * s * 0.2, s * 0.13, s * 0.07, a, 0, Math.PI * 2);
        context.fill();
      }
      context.fillStyle = '#7a4a21';
      context.beginPath();
      context.arc(0, -h, s * 0.16, 0, Math.PI * 2);
      context.fill();
    } else {
      // mound (pumpkin): wide leaves, then a big orange fruit.
      context.fillStyle = leaf;
      for (const dx of [-s * 0.3, 0, s * 0.3]) {
        context.beginPath();
        context.ellipse(dx, -s * 0.16, s * 0.26, s * 0.14, 0, 0, Math.PI * 2);
        context.fill();
      }
      if (stage >= 2) {
        context.fillStyle = fruit;
        context.beginPath();
        context.arc(0, -s * 0.05, s * (0.18 + 0.07 * stage), 0, Math.PI * 2);
        context.fill();
        context.strokeStyle = '#c85a10';
        context.lineWidth = s * 0.03;
        for (const dx of [-s * 0.12, 0, s * 0.12]) {
          context.beginPath();
          context.moveTo(dx, -s * (0.05 + 0.18 + 0.07 * stage));
          context.quadraticCurveTo(dx * 1.4, -s * 0.05, dx, -s * 0.05 + s * (0.18 + 0.07 * stage));
          context.stroke();
        }
      }
    }
    context.restore();
  }

  function drawPlot(garden, index, pointer) {
    const plot = garden.plots[index];
    const rect = plotRect(index);
    const hovered = pointer.inside && inRect(rect, pointer.x, pointer.y);
    // Soil: darker when wet, pale when dry.
    context.fillStyle = plot.moisture > 0 ? PALETTE.soilWet : PALETTE.soilDry;
    roundRect(context, rect.x, rect.y, rect.width, rect.height, 10);
    context.fill();
    context.strokeStyle = PALETTE.bedEdge;
    context.lineWidth = 2;
    context.stroke();
    // Furrows.
    context.strokeStyle = 'rgba(0,0,0,0.12)';
    context.lineWidth = 3;
    for (let line = 1; line <= 2; line += 1) {
      const y = rect.y + (rect.height / 3) * line;
      context.beginPath();
      context.moveTo(rect.x + 10, y);
      context.lineTo(rect.x + rect.width - 10, y);
      context.stroke();
    }
    const cx = rect.x + rect.width / 2;
    const baseY = rect.y + rect.height - 16;
    const sway = Math.sin(garden.state.time * 1.2 + index * 1.7) * 0.03;
    if (plot.weed) {
      // Weeds: scruffy tufts; click to pull.
      context.strokeStyle = '#5d8a3c';
      context.lineWidth = 3;
      for (const dx of [-34, -12, 8, 30]) {
        context.beginPath();
        context.moveTo(cx + dx, baseY);
        context.quadraticCurveTo(cx + dx + 6, baseY - 26, cx + dx - 4, baseY - 40);
        context.stroke();
      }
      text('weed — click to pull', cx, rect.y + 8, 13, '#e8f5d8', 'center');
    } else if (plot.withered) {
      context.strokeStyle = '#8a6b3a';
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(cx - 14, baseY);
      context.lineTo(cx - 4, baseY - 34);
      context.lineTo(cx + 8, baseY - 18);
      context.stroke();
      text('withered — click to clear', cx, rect.y + 8, 13, '#f5d8a8', 'center');
    } else if (plot.crop >= 0) {
      const crop = CROPS[plot.crop];
      const stage = garden.stageOf(plot);
      if (stage === 4) {
        // Ready: a warm glow so the eye finds harvests at a glance.
        context.fillStyle = 'rgba(255,217,77,0.28)';
        context.beginPath();
        context.arc(cx, baseY - 26, 46, 0, Math.PI * 2);
        context.fill();
      }
      drawPlant(crop, stage, cx, baseY, 52, sway);
      if (plot.aphids) {
        context.fillStyle = '#2b2b2b';
        for (const [dx, dy] of [[-18, -52], [-6, -60], [8, -50], [18, -58]]) {
          context.beginPath();
          context.arc(cx + dx, baseY + dy, 3.5, 0, Math.PI * 2);
          context.fill();
        }
        text('aphids! click to shoo', cx, rect.y + 8, 13, '#ffe1e1', 'center');
      } else if (stage === 4) {
        text('READY — click to harvest', cx, rect.y + 8, 13, '#fff3c4', 'center', 'bold');
      } else if (plot.moisture === 0) {
        context.fillStyle = '#4fc3f7';
        context.beginPath();
        context.moveTo(cx + 58, rect.y + 26);
        context.quadraticCurveTo(cx + 70, rect.y + 12, cx + 58, rect.y + 4);
        context.quadraticCurveTo(cx + 46, rect.y + 12, cx + 58, rect.y + 26);
        context.fill();
        text('thirsty', cx, rect.y + 8, 13, '#cfeeff', 'center');
      }
      // Growth pips under the plant.
      for (let pip = 0; pip < 4; pip += 1) {
        context.fillStyle = pip < stage ? '#7ed957' : 'rgba(255,255,255,0.35)';
        context.beginPath();
        context.arc(rect.x + 16 + pip * 12, rect.y + rect.height - 8, 3.5, 0, Math.PI * 2);
        context.fill();
      }
    } else {
      text('empty bed', cx, rect.y + rect.height / 2 - 8, 14, 'rgba(255,255,255,0.45)', 'center');
    }
    if (hovered) {
      context.strokeStyle = '#fff8e7';
      context.lineWidth = 3;
      roundRect(context, rect.x, rect.y, rect.width, rect.height, 10);
      context.stroke();
    }
  }

  function drawTopbar(garden) {
    const state = garden.state;
    context.fillStyle = PALETTE.panel;
    context.fillRect(0, 0, FIELD.width, TOPBAR.height);
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(0, TOPBAR.height - 2, FIELD.width, 2);
    text('SUNNY ROWS', 16, 14, 26, PALETTE.title, 'left', 'bold');
    text('Spring', 210, 18, 18, PALETTE.muted, 'left');
    const shownDay = Math.min(state.day, SEASON_DAYS);
    const today = WEATHER[state.weather[shownDay - 1]];
    text(`${today.glyph} ${today.label}`, 330, 18, 18, PALETTE.text, 'left');
    text(`DAY ${shownDay} / ${SEASON_DAYS}`, 560, 14, 22, PALETTE.title, 'center', 'bold');
    // Coins and the season goal.
    context.fillStyle = PALETTE.gold;
    context.beginPath();
    context.arc(880, 28, 12, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#8a6b10';
    text('¢', 880, 17, 16, '#8a6b10', 'center', 'bold');
    text(`${state.coins} coins`, 900, 16, 20, PALETTE.title, 'left', 'bold');
    text(`Goal ${SEASON_GOAL} · earned ${state.earned}`, 990, 19, 15, PALETTE.muted, 'left');
    const goalWidth = 110;
    context.fillStyle = '#e5d9b8';
    roundRect(context, 1150, 20, goalWidth, 12, 6);
    context.fill();
    context.fillStyle = PALETTE.gold;
    const filled = Math.min(1, state.earned / SEASON_GOAL);
    if (filled > 0) {
      roundRect(context, 1150, 20, goalWidth * filled, 12, 6);
      context.fill();
    }
  }

  function drawCalendar(garden) {
    const state = garden.state;
    text('SPRING', CALENDAR.x, CALENDAR.y + 16, 15, PALETTE.muted, 'left', 'bold');
    for (let day = 0; day < SEASON_DAYS; day += 1) {
      const rect = calendarRect(day);
      const weather = WEATHER[state.weather[day]];
      const isToday = day + 1 === state.day;
      const isPast = day + 1 < state.day;
      context.fillStyle = isToday ? '#fff3c4' : PALETTE.panel;
      roundRect(context, rect.x, rect.y, rect.width, rect.height, 8);
      context.fill();
      context.strokeStyle = isToday ? PALETTE.gold : PALETTE.panelEdge;
      context.lineWidth = isToday ? 3 : 1;
      context.stroke();
      context.globalAlpha = isPast ? 0.45 : 1;
      text(`Day ${day + 1}`, rect.x + rect.width / 2, rect.y + 6, 13, PALETTE.text, 'center', isToday ? 'bold' : '');
      text(`${weather.glyph} ${weather.label}`, rect.x + rect.width / 2, rect.y + 26, 13, PALETTE.muted, 'center');
      context.globalAlpha = 1;
    }
  }

  function drawSidebar(garden, pointer) {
    const state = garden.state;
    // Seed packets.
    text('SEEDS — click to pick, + to buy', SIDEBAR.x, SIDEBAR.y - 4, 14, PALETTE.text, 'left', 'bold');
    for (let index = 0; index < CROPS.length; index += 1) {
      const crop = CROPS[index];
      const rect = seedPacketRect(index);
      const selected = state.tool !== 'can' && state.tool === index;
      const hovered = pointer.inside && inRect(rect, pointer.x, pointer.y);
      context.fillStyle = selected ? '#fff3c4' : PALETTE.panel;
      roundRect(context, rect.x, rect.y, rect.width, rect.height, 8);
      context.fill();
      context.strokeStyle = selected ? PALETTE.gold : PALETTE.panelEdge;
      context.lineWidth = selected ? 3 : 1;
      context.stroke();
      context.fillStyle = crop.leaf;
      context.beginPath();
      context.arc(rect.x + 20, rect.y + rect.height / 2, 11, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = crop.fruit;
      context.beginPath();
      context.arc(rect.x + 20, rect.y + rect.height / 2, 5, 0, Math.PI * 2);
      context.fill();
      text(crop.name, rect.x + 38, rect.y + 6, 15, PALETTE.text, 'left', 'bold');
      const fav = garden.isFavourite(index);
      text(fav ? '♥ Spring' : 'slow in Spring', rect.x + 38, rect.y + 26, 12, fav ? '#4d8a3f' : PALETTE.muted, 'left');
      text(`x${state.seeds[index]}`, rect.x + rect.width - 88, rect.y + 12, 16, PALETTE.text, 'right', 'bold');
      const buy = seedBuyRect(index);
      context.fillStyle = state.coins >= crop.seedPrice ? '#7cb85c' : '#c9bda6';
      roundRect(context, buy.x, buy.y, buy.width, buy.height, 6);
      context.fill();
      text(`+${crop.seedPrice}¢`, buy.x + buy.width / 2, buy.y + 8, 12, '#ffffff', 'center', 'bold');
      if (hovered) {
        context.strokeStyle = '#fff8e7';
        context.lineWidth = 2;
        roundRect(context, rect.x, rect.y, rect.width, rect.height, 8);
        context.stroke();
      }
    }
    // Harvest basket.
    const top = harvestRowsTop();
    text('HARVEST BASKET', SIDEBAR.x, top - 24, 14, PALETTE.text, 'left', 'bold');
    let basketValue = 0;
    for (let index = 0; index < CROPS.length; index += 1) {
      const crop = CROPS[index];
      const y = top + index * (HARVEST_ROW.height + HARVEST_ROW.gap);
      context.fillStyle = 'rgba(255,248,231,0.75)';
      roundRect(context, SIDEBAR.x, y, SIDEBAR.width, HARVEST_ROW.height, 6);
      context.fill();
      context.fillStyle = crop.fruit;
      context.beginPath();
      context.arc(SIDEBAR.x + 14, y + HARVEST_ROW.height / 2, 7, 0, Math.PI * 2);
      context.fill();
      text(crop.name, SIDEBAR.x + 28, y + 7, 14, PALETTE.text, 'left');
      text(`x${state.harvest[index]}`, SIDEBAR.x + SIDEBAR.width - 70, y + 7, 14, PALETTE.text, 'right', 'bold');
      text(`${crop.sellPrice}¢ each`, SIDEBAR.x + SIDEBAR.width - 8, y + 7, 12, PALETTE.muted, 'right');
      basketValue += state.harvest[index] * crop.sellPrice;
    }
    const sell = sellRect();
    const hovered = pointer.inside && inRect(sell, pointer.x, pointer.y);
    context.fillStyle = basketValue > 0 ? '#e8a13c' : '#c9bda6';
    roundRect(context, sell.x, sell.y, sell.width, sell.height, 8);
    context.fill();
    if (hovered && basketValue > 0) {
      context.strokeStyle = '#fff8e7';
      context.lineWidth = 2;
      context.stroke();
    }
    text(basketValue > 0 ? `SELL ALL — ${basketValue}¢  (S)` : 'SELL ALL  (S)', sell.x + sell.width / 2, sell.y + 12, 15, '#ffffff', 'center', 'bold');
  }

  function drawBottombar(garden, pointer) {
    const state = garden.state;
    const hand = handRect();
    context.fillStyle = PALETTE.panel;
    roundRect(context, hand.x, hand.y, hand.width, hand.height, 10);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1;
    context.stroke();
    text('IN HAND', hand.x + 12, hand.y + 8, 12, PALETTE.muted, 'left', 'bold');
    if (state.tool === 'can') {
      drawCan(hand.x + 52, hand.y + 44, 34, state.canWater, -0.15);
      text('Watering can', hand.x + 84, hand.y + 12, 16, PALETTE.text, 'left', 'bold');
      text(`${state.canWater} / ${CAN_CAPACITY} water`, hand.x + 84, hand.y + 34, 13, PALETTE.muted, 'left');
    } else {
      const crop = CROPS[state.tool];
      context.fillStyle = crop.leaf;
      roundRect(context, hand.x + 26, hand.y + 22, 46, 40, 6);
      context.fill();
      context.fillStyle = crop.fruit;
      context.beginPath();
      context.arc(hand.x + 49, hand.y + 42, 10, 0, Math.PI * 2);
      context.fill();
      text(`${crop.name} seeds`, hand.x + 84, hand.y + 12, 16, PALETTE.text, 'left', 'bold');
      text(`x${state.seeds[state.tool]} in pocket · W for can`, hand.x + 84, hand.y + 34, 13, PALETTE.muted, 'left');
    }
    text('Click a bed: plant · water · harvest', hand.x + hand.width + 16, BOTTOMBAR.y + 16, 13, '#e8f5d8', 'left');
    text('1–5 seeds · W can · F refill · S sell · P pause', hand.x + hand.width + 16, BOTTOMBAR.y + 38, 13, '#cfe8b8', 'left');
    if (state.message) {
      // Centred in the free gap between the hints and the End Day button.
      context.fillStyle = 'rgba(46,61,36,0.92)';
      const width = context.measureText(state.message).width + 28;
      roundRect(context, 740 - width / 2, BOTTOMBAR.y + 62, width, 26, 8);
      context.fill();
      text(state.message, 740, BOTTOMBAR.y + 68, 14, '#fff8e7', 'center');
    }
    const end = endDayRect();
    const endHovered = pointer.inside && inRect(end, pointer.x, pointer.y);
    context.fillStyle = '#7cb85c';
    roundRect(context, end.x, end.y, end.width, end.height, 10);
    context.fill();
    if (endHovered) {
      context.strokeStyle = '#fff8e7';
      context.lineWidth = 2;
      context.stroke();
    }
    text(state.over ? 'SEASON OVER' : 'END DAY  (E)', end.x + end.width / 2, end.y + 14, 17, '#ffffff', 'center', 'bold');
    text(state.over ? '' : 'sleep & grow', end.x + end.width / 2, end.y + 38, 13, '#e8f5d8', 'center');
    const pond = pondRect();
    context.fillStyle = '#4fc3f7';
    context.beginPath();
    context.ellipse(pond.x + pond.width / 2, pond.y + pond.height / 2, pond.width / 2, pond.height / 2 - 4, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#2b8fc7';
    context.beginPath();
    context.ellipse(pond.x + pond.width / 2, pond.y + pond.height / 2 + 6, pond.width / 2 - 10, pond.height / 2 - 12, 0, 0, Math.PI * 2);
    context.fill();
    text('POND', pond.x + pond.width / 2, pond.y + 10, 13, '#ffffff', 'center', 'bold');
    text('click / F', pond.x + pond.width / 2, pond.y + 30, 12, '#e8f7ff', 'center');
    text('refill can', pond.x + pond.width / 2, pond.y + 46, 12, '#e8f7ff', 'center');
  }

  function drawField(garden, pointer) {
    const season = { sky: '#bfe3a8' };
    context.fillStyle = season.sky;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // Rolling grass with a fence around the beds.
    context.fillStyle = PALETTE.grass;
    context.fillRect(0, CALENDAR.y + CALENDAR.height + 4, FIELD.width, FIELD.height - CALENDAR.y - CALENDAR.height - 4);
    context.fillStyle = PALETTE.grassDark;
    for (let stripe = 0; stripe < 6; stripe += 1) {
      context.fillRect(0, 150 + stripe * 96, FIELD.width, 10);
    }
    context.fillStyle = PALETTE.fence;
    context.fillRect(BEDS.x - 14, BEDS.y - 14, BEDS.cols * (BEDS.plotWidth + BEDS.gapX) - BEDS.gapX + 28, 8);
    context.fillRect(BEDS.x - 14, BEDS.y + BEDS.rows * (BEDS.plotHeight + BEDS.gapY) - BEDS.gapY + 6, BEDS.cols * (BEDS.plotWidth + BEDS.gapX) - BEDS.gapX + 28, 8);
    for (let index = 0; index < BEDS.cols * BEDS.rows; index += 1) drawPlot(garden, index, pointer);
    // Floating labels.
    for (const floater of garden.state.floaters) {
      context.globalAlpha = Math.min(1, floater.life);
      text(floater.text, floater.x, floater.y, 15, floater.color, 'center', 'bold');
      context.globalAlpha = 1;
    }
  }

  function drawPanel(title, lines, prompt, accent) {
    const height = 120 + lines.length * PANEL.line + 56;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(32,48,31,0.55)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.panel;
    roundRect(context, x, y, PANEL.width, height, 16);
    context.fill();
    context.strokeStyle = accent || PALETTE.panelEdge;
    context.lineWidth = 3;
    context.stroke();
    text(title, FIELD.width / 2, y + 26, 34, PALETTE.title, 'center', 'bold');
    lines.forEach((line, index) => {
      text(line, FIELD.width / 2, y + 84 + index * PANEL.line, 17, PALETTE.text, 'center');
    });
    text(prompt, FIELD.width / 2, y + height - 44, 16, PALETTE.muted, 'center', 'bold');
  }

  function drawTitle(garden, best) {
    const lines = [
      'Plant seeds, water them with your can, and harvest before the season ends.',
      'Lettuce and Carrots love Spring and grow fast — Tomatoes, Sunflowers',
      'and Pumpkins pay more but grow slowly until Summer. Rain waters free.',
      `Earn ${SEASON_GOAL} coins by the end of Day ${SEASON_DAYS} to beat the season.`,
    ];
    if (best > 0) lines.push(`Best season so far: ${best} coins earned.`);
    drawPanel('SUNNY ROWS', lines, 'Press SPACE or click to start  ·  1–5 seeds · W can · E end day', PALETTE.gold);
  }

  function drawOver(garden, best) {
    const state = garden.state;
    const met = state.earned >= SEASON_GOAL;
    const lines = [
      met ? `Season goal beaten — ${state.earned} coins earned (goal ${SEASON_GOAL})!` : `Season goal missed — ${state.earned} of ${SEASON_GOAL} coins earned.`,
      `Harvested ${state.stats.harvested} crops · planted ${state.stats.planted} · watered ${state.stats.watered} times.`,
      `Weeds pulled ${state.stats.weedsPulled} · aphids shooed ${state.stats.aphidsShooed}.`,
      `Best season: ${best} coins earned.`,
    ];
    drawPanel(met ? 'A GOLDEN HARVEST!' : 'SEASON OVER', lines, 'Press R or click to plant a new season', met ? PALETTE.gold : PALETTE.panelEdge);
  }

  function drawCursorCan(garden, pointer) {
    if (!pointer.inside) return;
    const inBeds = plotAt(pointer.x, pointer.y) >= 0;
    const state = garden.state;
    if (state.tool === 'can') {
      drawCan(pointer.x + 16, pointer.y - 6, 30, state.canWater, -0.35);
      if (inBeds) {
        context.fillStyle = '#4fc3f7';
        for (let drop = 0; drop < 3; drop += 1) {
          context.beginPath();
          context.arc(pointer.x + 34 + drop * 4, pointer.y + 14 + drop * 10, 2.5, 0, Math.PI * 2);
          context.fill();
        }
      }
    } else {
      const crop = CROPS[state.tool];
      context.fillStyle = crop.leaf;
      roundRect(context, pointer.x + 8, pointer.y - 22, 26, 22, 4);
      context.fill();
      context.fillStyle = crop.fruit;
      context.beginPath();
      context.arc(pointer.x + 21, pointer.y - 11, 6, 0, Math.PI * 2);
      context.fill();
    }
  }

  function draw(garden, screen, best, pointer) {
    resize();
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(-view.x / view.scale, -view.y / view.scale, FIELD.width + (2 * view.x) / view.scale, FIELD.height + (2 * view.y) / view.scale);
    drawField(garden, pointer);
    drawTopbar(garden);
    drawCalendar(garden);
    drawSidebar(garden, pointer);
    drawBottombar(garden, pointer);
    if (screen === SCREEN_TITLE) drawTitle(garden, best);
    else if (screen === SCREEN_OVER) drawOver(garden, best);
    else if (screen === SCREEN_PAUSED) {
      context.fillStyle = 'rgba(32,48,31,0.55)';
      context.fillRect(0, 0, FIELD.width, FIELD.height);
      text('PAUSED', FIELD.width / 2, FIELD.height / 2 - 20, 40, '#fff8e7', 'center', 'bold');
      text('Press P to keep gardening', FIELD.width / 2, FIELD.height / 2 + 30, 18, '#e8f5d8', 'center');
    }
    if (screen === SCREEN_PLAY) drawCursorCan(garden, pointer);
  }

  return { draw, resize, toLogical };
}
