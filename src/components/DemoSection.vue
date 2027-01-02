<script setup>
import { reactive, ref, computed, onBeforeUnmount } from 'vue';
import AppIcon from './AppIcon.vue';
import { openLead } from '../store.js';
import { trackGoal } from '../composables/useLead.js';

// Упрощённая модель дома для демонстрации — в реальной системе это данные с контроллеров.
// Показываем функции пакетов Базовый и Оптима: отопление, кондиционер (ИК), замок, охрана, камера, протечка.
// temp — уставка отопления, acTemp — до скольких охлаждает кондиционер. У каждой комнаты своё состояние.
const rooms = reactive([
  { id: 'living', name: 'Гостиная', ac: true, acTemp: 24, temp: 22 },
  { id: 'kitchen', name: 'Кухня', ac: false, acTemp: 25, temp: 21 },
  { id: 'bedroom', name: 'Спальня', ac: true, acTemp: 23, temp: 20 },
  { id: 'kids', name: 'Детская', ac: false, acTemp: 24, temp: 23 },
]);
const home = reactive({ locked: false, guard: false, valveOpen: true, leak: false });
const activeRoom = ref('living');
const room = computed(() => rooms.find((r) => r.id === activeRoom.value));
const acOn = computed(() => rooms.filter((r) => r.ac).length);
const avgTemp = computed(() => (rooms.reduce((s, r) => s + r.temp, 0) / rooms.length).toFixed(1));
const activeScene = ref('');
const interactions = ref(0);

// Лента чата — как в настоящем боте: короткие сообщения «эмодзи **Место**: что случилось»,
// новые снизу. out — сообщение посетителя (нажатая кнопка клавиатуры).
const feed = ref([{ id: 0, emoji: '✅', place: 'Дом', text: 'всё в порядке', time: now() }]);
let feedId = 1;
function now() {
  return new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
}
function push(emoji, place, text, extra = {}) {
  feed.value = [...feed.value, { id: feedId++, emoji, place, text, time: now(), ...extra }].slice(-5);
}
const deg = (v) => String(v).replace('.', ',');
function touch() {
  interactions.value += 1;
  if (interactions.value === 1) trackGoal('demo_interaction');
}

const scenes = [
  { id: 'leave', icon: 'door', label: 'Ухожу' },
  { id: 'home', icon: 'home', label: 'Я дома' },
  { id: 'night', icon: 'moon', label: 'Ночь' },
  { id: 'morning', icon: 'sun', label: 'Утро' },
];

function runScene(id) {
  touch();
  cancelTempMessages(); // сценарий сам сообщает о температуре
  activeScene.value = id;
  if (id === 'leave') {
    rooms.forEach((r) => { r.ac = false; r.temp = 18; });
    Object.assign(home, { locked: true, guard: true });
    push('🚪', 'Ухожу', 'свет выключен, дверь заперта, охрана включена, отопление 18°');
  } else if (id === 'home') {
    rooms.forEach((r) => { r.temp = 22; });
    rooms[0].ac = true;
    Object.assign(home, { locked: false, guard: false });
    push('🏠', 'Я дома', 'охрана снята, в гостиной кондиционер, везде 22°');
  } else if (id === 'night') {
    rooms.forEach((r) => { r.ac = false; r.temp = r.id === 'bedroom' || r.id === 'kids' ? 20 : 19; });
    Object.assign(home, { locked: true, guard: true });
    push('🌙', 'Ночь', 'дверь заперта, охрана включена, в спальнях 20°');
  } else if (id === 'morning') {
    rooms.forEach((r) => { r.temp = 22; });
    Object.assign(home, { guard: false });
    push('☀️', 'Утро', 'охрана снята, комнаты прогреты до 22°');
  }
}

// Изменение температуры: сообщение в чат через паузу после последнего нажатия (серия кликов — одно сообщение).
const tempTimers = {};
function changeTemp(r, delta) {
  touch();
  activeScene.value = '';
  const from = tempTimers[r.id]?.from ?? r.temp;
  r.temp = Math.min(28, Math.max(16, r.temp + delta));
  clearTimeout(tempTimers[r.id]?.t);
  tempTimers[r.id] = {
    from,
    t: setTimeout(() => {
      delete tempTimers[r.id];
      if (r.temp === from) return;
      push(r.temp > from ? '🔥' : '🌡', r.name, `отопление — ${r.temp > from ? 'теплее' : 'прохладнее'}, держим ${r.temp}°`);
    }, 700),
  };
}
function cancelTempMessages() {
  for (const id of Object.keys(tempTimers)) {
    clearTimeout(tempTimers[id].t);
    delete tempTimers[id];
  }
}

let leakTimer;
function simulateLeak() {
  touch();
  if (home.leak) return;
  home.leak = true;
  push('🚨', 'Ванная', 'протечка — есть', { alarm: true });
  leakTimer = setTimeout(() => {
    home.valveOpen = false;
    push('🚰', 'Ванная', 'кран воды перекрыт автоматически');
  }, 1200);
}
function resetLeak() {
  touch();
  Object.assign(home, { leak: false, valveOpen: true });
  push('✅', 'Ванная', 'протечки нет, вода подана');
}
onBeforeUnmount(() => { clearTimeout(leakTimer); cancelTempMessages(); });

function toggleAc(r) {
  touch();
  activeScene.value = '';
  r.ac = !r.ac;
  push('❄️', r.name, r.ac ? `кондиционер включён, охлаждение до ${r.acTemp}°` : 'кондиционер выключен');
}
function snapshot() {
  touch();
  push('📷', 'Двор', 'снимок с камеры', { photo: true });
}
function toggleLock() {
  touch();
  home.locked = !home.locked;
  push(home.locked ? '🔒' : '🔓', 'Дверь', home.locked ? 'заперта' : 'открыта из приложения');
}

// Клавиатура бота: кнопка — сообщение посетителя и ответ бота со сводкой.
const keyboard = [
  { id: 'all', label: '📋 Всё' },
  { id: 'rooms', label: '🏠 Комнаты' },
  { id: 'params', label: '📊 Параметры' },
];
function ask(k) {
  touch();
  push('', '', k.label, { out: true });
  if (k.id === 'all') {
    push('🏠', 'Дом', '', {
      lines: [
        `🌡 ${deg(avgTemp.value)} °C в среднем`,
        `❄️ кондиционеры ${acOn.value} из ${rooms.length}`,
        home.locked ? '🔒 дверь заперта' : '🔓 дверь открыта',
        home.guard ? '🛡 охрана включена' : '🛡 охрана снята',
        home.leak ? '🚨 протечка в ванной' : '💧 протечек нет',
      ],
    });
  } else if (k.id === 'rooms') {
    push('🏠', 'Комнаты', '', { lines: rooms.map((r) => `${r.name} · ${r.temp}°${r.ac ? ' · ❄️' : ''}`) });
  } else {
    push('📊', 'Параметры', '', {
      lines: [`🌡 ${deg(room.value.temp + 0.5)} °C · уставка ${room.value.temp}`, '💧 45 %', '⚡ 12,4 кВт·ч за сегодня', home.valveOpen ? '🚰 вода подана' : '🚰 кран перекрыт'],
    });
  }
}

const wantThis = () => openLead({
  type: 'consultation',
  title: 'Хочу такой же дом',
  subtitle: 'Инженер расскажет, какие сценарии подойдут именно вам, и подготовит смету',
  source: 'демо-панель',
});
</script>

<template>
  <section id="demo" class="section section--alt">
    <div class="container">
      <div v-reveal class="section-head section-head--center">
        <div class="eyebrow">Попробуйте сами</div>
        <h2 class="h2">Управляйте домом прямо сейчас</h2>
        <p class="lead">
          Это живая демонстрация. Нажмите на сценарий, включите кондиционер, запросите снимок с камеры
          или устройте «протечку» — и посмотрите, как дом реагирует и что приходит вам в Telegram.
        </p>
      </div>

      <div v-reveal class="demo">
        <!-- панель управления -->
        <div class="dash card">
          <div class="dash__head">
            <div>
              <div class="dash__title">Мой дом</div>
              <div class="dash__sub">
                <span class="pulse-dot" :class="{ alarm: home.leak }" />
                {{ home.leak ? 'Тревога: протечка' : home.guard ? 'Под охраной' : 'Все дома' }}
              </div>
            </div>
            <div class="dash__stats">
              <div><small>Средняя t°</small><b>{{ avgTemp }}°</b></div>
              <div><small>Кондиционеры</small><b>{{ acOn }}/{{ rooms.length }}</b></div>
            </div>
          </div>

          <div class="scenes">
            <button
              v-for="s in scenes"
              :key="s.id"
              class="scene"
              :class="{ active: activeScene === s.id }"
              @click="runScene(s.id)"
            >
              <AppIcon :name="s.icon" :size="22" />
              {{ s.label }}
            </button>
          </div>

          <div class="rooms">
            <div class="rooms__tabs" role="tablist">
              <button
                v-for="r in rooms"
                :key="r.id"
                role="tab"
                :aria-selected="activeRoom === r.id"
                :class="{ active: activeRoom === r.id }"
                @click="activeRoom = r.id"
              >
                <span class="dot" :class="{ on: r.ac }" />{{ r.name }}<small class="tab-temp">{{ r.temp }}°</small>
              </button>
            </div>

            <Transition name="room" mode="out-in">
            <div :key="room.id" class="room">
              <div class="ctrl">
                <div class="ctrl__label">
                  <AppIcon name="fan" :class="{ glow: room.ac, spin: room.ac }" />
                  <div><b>Кондиционер</b><small>{{ room.ac ? `Охлаждение до ${room.acTemp}° · ИК-модуль` : 'Выключен' }}</small></div>
                </div>
                <button class="switch" :class="{ on: room.ac }" role="switch" :aria-checked="room.ac" :aria-label="`Кондиционер: ${room.name}`" @click="toggleAc(room)" />
              </div>

              <div class="ctrl">
                <div class="ctrl__label">
                  <AppIcon name="thermo" />
                  <div><b>Отопление</b><small>Терморегулятор держит температуру</small></div>
                </div>
                <div class="stepper">
                  <button :aria-label="`Холоднее: ${room.name}`" :disabled="room.temp <= 16" @click="changeTemp(room, -1)">−</button>
                  <span>{{ room.temp }}°</span>
                  <button :aria-label="`Теплее: ${room.name}`" :disabled="room.temp >= 28" @click="changeTemp(room, 1)">+</button>
                </div>
              </div>
            </div>
            </Transition>
          </div>

          <div class="devices">
            <button class="dev" :class="{ ok: home.locked }" @click="toggleLock">
              <AppIcon :name="home.locked ? 'lock' : 'unlock'" />
              <span><b>Дверь</b><small>{{ home.locked ? 'Заперта' : 'Открыта' }}</small></span>
            </button>
            <button class="dev" :class="{ ok: home.guard }" @click="touch(); home.guard = !home.guard; push('🛡', 'Охрана', home.guard ? 'включена' : 'снята')">
              <AppIcon name="shield" />
              <span><b>Охрана</b><small>{{ home.guard ? 'Включена' : 'Снята' }}</small></span>
            </button>
            <button class="dev ok" @click="snapshot">
              <AppIcon name="camera" />
              <span><b>Камера</b><small>Нажмите: снимок в Telegram</small></span>
            </button>
            <button class="dev" :class="{ alarm: home.leak, ok: !home.leak }" @click="home.leak ? resetLeak() : simulateLeak()">
              <AppIcon name="drop" />
              <span>
                <b>{{ home.leak ? 'Протечка!' : 'Вода' }}</b>
                <small>{{ home.leak ? (home.valveOpen ? 'Перекрываем…' : 'Кран закрыт · сбросить') : 'Нажмите: «протечка»' }}</small>
              </span>
            </button>
          </div>
        </div>

        <!-- телефон: чат с ботом, как в Telegram (тёмная тема) -->
        <div class="phone force-dark">
          <div class="phone__notch" />
          <div class="tg">
            <div class="tg__head">
              <AppIcon name="chevron" class="tg__back" :size="20" :stroke="2.4" />
              <div class="tg__avatar"><AppIcon name="home" :size="18" :stroke="2.4" /></div>
              <div><b>A78 бот</b><small>бот</small></div>
            </div>
            <div class="tg__chat">
              <span class="tg__date">Сегодня</span>
              <TransitionGroup name="msg" tag="div" class="tg__feed">
                <div v-for="m in feed" :key="m.id" class="msg" :class="{ 'msg--out': m.out, 'msg--alarm': m.alarm }">
                  <span v-if="m.photo" class="msg__photo" aria-hidden="true"><i>LIVE · Двор</i></span>
                  <p v-if="m.out">{{ m.text }}</p>
                  <p v-else>
                    {{ m.emoji }} <b>{{ m.place }}</b><template v-if="m.text">: {{ m.text }}</template>
                    <template v-for="(l, i) in m.lines || []" :key="i"><br />{{ l }}</template>
                  </p>
                  <small>{{ m.time }}<template v-if="m.out"> ✓✓</template></small>
                </div>
              </TransitionGroup>
            </div>
            <div class="tg__input">Сообщение <AppIcon name="keyboard" :size="18" /></div>
            <div class="tg__kb">
              <button v-for="k in keyboard" :key="k.id" type="button" @click="ask(k)">{{ k.label }}</button>
            </div>
          </div>
        </div>
      </div>

      <div v-reveal class="demo__cta">
        <p>Понравилось? Настроим такие же сценарии под ваш дом и ваш распорядок.</p>
        <button class="btn btn--primary btn--lg" @click="wantThis">
          Хочу такой же дом
          <AppIcon name="arrow" :size="20" :stroke="2.2" />
        </button>
      </div>
    </div>
  </section>
</template>

<style scoped>
.demo {
  display: grid;
  grid-template-columns: 1fr 340px;
  gap: 32px;
  align-items: start;
}

.dash {
  padding: 28px;
  background: var(--card-grad);
}

.dash__head {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 22px;
}

.dash__title {
  font-size: 22px;
  font-weight: 800;
}

.dash__sub {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--muted);
  font-size: 14px;
}

.pulse-dot.alarm {
  background: var(--danger);
  animation: none;
  box-shadow: 0 0 12px var(--danger);
}

.dash__stats {
  display: flex;
  gap: 24px;
  text-align: right;
}

.dash__stats small {
  display: block;
  color: var(--dim);
  font-size: 12px;
}

.dash__stats b {
  font-size: 20px;
  font-variant-numeric: tabular-nums;
}

.scenes {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 10px;
  margin-bottom: 20px;
}

.scene {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 14px 8px;
  border-radius: 16px;
  border: 1px solid var(--line-2);
  background: var(--fill);
  font-weight: 700;
  font-size: 15px;
  transition: all 0.2s;
}

.scene:hover {
  border-color: rgba(255, 181, 71, 0.5);
}

.scene.active {
  background: var(--accent-grad);
  color: var(--on-accent);
  border-color: transparent;
  box-shadow: var(--glow);
}

.rooms {
  border: 1px solid var(--line);
  border-radius: 18px;
  padding: 6px;
  margin-bottom: 20px;
}

.rooms__tabs {
  display: flex;
  gap: 4px;
  overflow-x: auto;
  scrollbar-width: none;
}

.rooms__tabs button {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 10px 12px;
  border: 0;
  border-radius: 12px;
  background: transparent;
  color: var(--muted);
  font-weight: 600;
  font-size: 15px;
  white-space: nowrap;
}

.rooms__tabs button.active {
  background: var(--fill-2);
  color: var(--text);
}

.dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--dim);
}

.dot.on {
  background: var(--accent);
  box-shadow: 0 0 8px var(--accent);
}

.room {
  padding: 18px 14px 10px;
  display: grid;
  gap: 16px;
}

.ctrl {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
}

.ctrl__label {
  display: flex;
  align-items: center;
  gap: 14px;
  color: var(--muted);
}

.ctrl__label b {
  display: block;
  color: var(--text);
}

.ctrl__label small {
  font-size: 13px;
}

.glow {
  color: var(--accent);
  filter: drop-shadow(0 0 8px rgba(255, 181, 71, 0.8));
}

.switch {
  position: relative;
  width: 56px;
  height: 32px;
  border-radius: 999px;
  border: 0;
  background: var(--track);
  flex: none;
  transition: background 0.2s;
}

.switch::after {
  content: '';
  position: absolute;
  top: 4px;
  left: 4px;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: #fff;
  transition: transform 0.2s;
}

.switch.on {
  background: var(--accent-2);
}

.switch.on::after {
  transform: translateX(24px);
}

.spin {
  animation: spin 3s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.stepper {
  display: flex;
  align-items: center;
  gap: 4px;
  background: var(--fill-2);
  border-radius: 12px;
  padding: 4px;
}

.stepper button:disabled {
  opacity: 0.4;
  cursor: default;
}

.stepper button {
  width: 36px;
  height: 36px;
  border: 0;
  border-radius: 9px;
  background: var(--fill-2);
  font-size: 20px;
  font-weight: 700;
}

.stepper span {
  min-width: 44px;
  text-align: center;
  font-weight: 800;
  font-size: 18px;
  font-variant-numeric: tabular-nums;
}

.devices {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 10px;
}

.dev {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px;
  border-radius: 16px;
  border: 1px solid var(--line);
  background: var(--fill);
  text-align: left;
  color: var(--muted);
  transition: all 0.2s;
}

.dev b {
  display: block;
  color: var(--text);
  font-size: 15px;
}

.dev small {
  font-size: 12px;
  line-height: 1.3;
  display: block;
}

.dev.ok svg {
  color: var(--ok);
}

.dev.alarm {
  border-color: var(--danger);
  background: rgba(255, 93, 108, 0.12);
  animation: shake 0.5s;
}

.dev.alarm svg {
  color: var(--danger);
}

@keyframes shake {
  25% { transform: translateX(-4px); }
  75% { transform: translateX(4px); }
}

/* телефон */
.phone {
  position: sticky;
  top: 100px;
  border-radius: 40px;
  padding: 12px;
  background: #05070b;
  border: 1px solid var(--line-2);
  box-shadow: var(--shadow);
  display: flex;
  flex-direction: column;
}

.phone__notch {
  position: absolute;
  top: 20px;
  left: 50%;
  z-index: 2;
  width: 96px;
  height: 24px;
  margin-left: -48px;
  border-radius: 20px;
  background: #000;
}

/* Telegram, тёмная тема */
.tg {
  height: 600px;
  display: flex;
  flex-direction: column;
  border-radius: 30px;
  overflow: hidden;
  background: #0e1621;
  color: #e9edf2;
  font-family: -apple-system, system-ui, 'Segoe UI', Roboto, sans-serif;
}

.tg__head {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 44px 14px 10px 8px;
  background: #17212b;
}

.tg__back {
  color: #6ab3f3;
  flex: none;
}

.tg__head b {
  display: block;
  font-size: 15px;
  font-weight: 600;
}

.tg__head small {
  display: block;
  color: #7f91a4;
  font-size: 13px;
}

.tg__avatar {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: linear-gradient(135deg, #ffad55, #f7842a);
  color: #2a1608;
  display: grid;
  place-items: center;
  flex: none;
}

.tg__chat {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  gap: 8px;
  padding: 10px 8px;
  overflow: hidden;
}

.tg__date {
  align-self: center;
  padding: 2px 10px;
  border-radius: 999px;
  background: rgba(0, 0, 0, 0.35);
  color: #dfe6ee;
  font-size: 12px;
}

.tg__feed {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.msg {
  align-self: flex-start;
  max-width: 88%;
  padding: 7px 10px 5px;
  border-radius: 14px 14px 14px 4px;
  background: #182533;
  font-size: 14px;
  line-height: 1.35;
}

.msg p {
  margin: 0;
}

.msg b {
  font-weight: 700;
}

.msg small {
  display: block;
  text-align: right;
  font-size: 11px;
  color: #6d7f8f;
  margin-top: 1px;
}

.msg--out {
  align-self: flex-end;
  border-radius: 14px 14px 4px 14px;
  background: #2b5278;
}

.msg--out small {
  color: #7da8d3;
}

.msg--alarm {
  box-shadow: inset 0 0 0 1px rgba(255, 93, 108, 0.45);
}

.msg__photo {
  position: relative;
  display: block;
  width: 200px;
  max-width: 100%;
  height: 112px;
  margin: 0 0 6px;
  border-radius: 10px;
  overflow: hidden;
  background:
    linear-gradient(180deg, rgba(0, 0, 0, 0) 40%, rgba(0, 0, 0, 0.5)),
    radial-gradient(90px 40px at 70% 80%, #2d3a2c, transparent),
    linear-gradient(170deg, #2b3a52 0%, #1d2836 55%, #233024 56%, #1a2419 100%);
}

.msg__photo::before {
  content: '';
  position: absolute;
  left: 22%;
  bottom: 22%;
  width: 30%;
  height: 46%;
  background: #141c28;
  clip-path: polygon(0 35%, 50% 0, 100% 35%, 100% 100%, 0 100%);
}

.msg__photo i {
  position: absolute;
  top: 6px;
  left: 8px;
  font-style: normal;
  font-size: 10px;
  font-weight: 700;
  padding: 2px 6px;
  border-radius: 4px;
  background: rgba(0, 0, 0, 0.55);
  color: #fff;
}

.msg-enter-active {
  transition: all 0.35s cubic-bezier(0.2, 0.8, 0.2, 1);
}

.msg-leave-active {
  display: none;
}

.msg-move {
  transition: transform 0.35s;
}

.msg-enter-from {
  opacity: 0;
  transform: translateY(12px) scale(0.97);
}

.tg__input {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 0 8px 8px;
  padding: 9px 14px;
  border-radius: 20px;
  background: #17212b;
  color: #6d7f8f;
  font-size: 14px;
}

.tg__kb {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px;
  padding: 8px 6px 14px;
  background: #17212b;
}

.tg__kb button {
  padding: 10px 2px;
  border: 0;
  border-radius: 8px;
  background: #232e3c;
  color: #e9edf2;
  font: inherit;
  font-size: 13px;
  cursor: pointer;
  transition: background 0.15s;
}

.tg__kb button:hover {
  background: #2b3949;
}

.tab-temp {
  margin-left: 6px;
  font-size: 12px;
  font-weight: 600;
  color: var(--dim);
  font-variant-numeric: tabular-nums;
}

.room-enter-active,
.room-leave-active {
  transition: opacity 0.18s ease, transform 0.18s ease;
}

.room-enter-from {
  opacity: 0;
  transform: translateX(14px);
}

.room-leave-to {
  opacity: 0;
  transform: translateX(-14px);
}

.demo__cta {
  margin-top: 56px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 24px;
  flex-wrap: wrap;
  text-align: center;
}

.demo__cta p {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  color: var(--muted);
}

@media (max-width: 1024px) {
  .demo {
    grid-template-columns: 1fr;
  }

  .phone {
    position: static;
    max-width: 400px;
    width: 100%;
    margin: 0 auto;
  }

  .tg {
    height: 540px;
  }
}

@media (max-width: 640px) {
  .dash {
    padding: 18px 14px;
  }

  .dash__head {
    flex-direction: column;
  }

  .dash__stats {
    text-align: left;
  }

  .scenes,
  .devices {
    grid-template-columns: repeat(2, 1fr);
  }

  .rooms__tabs button {
    flex: none;
  }

  .demo__cta .btn {
    width: 100%;
  }
}
</style>
