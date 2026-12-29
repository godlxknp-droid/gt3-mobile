export class Input {
  constructor() {
    this.keys = {};
    this.touch = { left: false, right: false, gas: false, brake: false, hand: false };
    this.steer = 0;
    this.throttle = 0;
    this.brake = 0;
    this.handbrake = false;

    window.addEventListener('keydown', (e) => {
      this.keys[e.code] = true;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    });
    window.addEventListener('keyup', (e) => {
      this.keys[e.code] = false;
    });
    window.addEventListener('blur', () => {
      this.keys = {};
      for (const k of Object.keys(this.touch)) this.touch[k] = false;
    });

    const bind = (id, key) => {
      const el = document.getElementById(id);
      if (!el) return;
      const set = (v) => (e) => {
        e.preventDefault();
        this.touch[key] = v;
        el.classList.toggle('active', v);
      };
      el.addEventListener('pointerdown', set(true));
      el.addEventListener('pointerup', set(false));
      el.addEventListener('pointercancel', set(false));
      el.addEventListener('pointerleave', set(false));
      el.addEventListener('contextmenu', (e) => e.preventDefault());
    };
    bind('btnLeft', 'left');
    bind('btnRight', 'right');
    bind('btnGas', 'gas');
    bind('btnBrake', 'brake');
    bind('btnHand', 'hand');
  }

  update(dt) {
    const k = this.keys;
    const left = k.ArrowLeft || k.KeyA || this.touch.left;
    const right = k.ArrowRight || k.KeyD || this.touch.right;
    const gas = k.ArrowUp || k.KeyW || this.touch.gas;
    const brake = k.ArrowDown || k.KeyS || this.touch.brake;
    const hand = k.Space || this.touch.hand;
    const target = (left ? 1 : 0) - (right ? 1 : 0);
    this.steer += (target - this.steer) * Math.min(1, 12 * dt);
    this.throttle = gas ? 1 : 0;
    this.brake = brake ? 1 : 0;
    this.handbrake = !!hand;
  }
}
