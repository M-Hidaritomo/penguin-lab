// モーション（docs/design/website-design.md 11章）。React なし、motion の素の JS API を使う。
// 動かすのは opacity と transform だけ。一度だけ再生する。
// サイズ削減のため animate は motion/mini（WAAPI 版）。y / scale の短縮は使えないので transform の文字列で書く。
import { hover, inView } from 'motion';
import { animate } from 'motion/mini';
import { columnDelaySeconds, columnIndex } from '../lib/grid-column';

declare global {
  interface Window {
    __jsMotionTimer?: number;
  }
}

type El = HTMLElement;
type Ease = [number, number, number, number];

const EASE: Ease = [0.22, 1, 0.36, 1];

const all = (selector: string) => Array.from(document.querySelectorAll<El>(selector));

/** 隠した状態から始めて data-revealed を付け、再生する。終わったらインラインの opacity を外す。 */
function reveal(el: El, keyframes: Record<string, string[] | number[]>, delay: number, duration = 0.6) {
  el.style.opacity = '0'; // 遅れ（delay）の待ち時間中に一瞬見えないように
  el.setAttribute('data-revealed', '');
  const restore = () => {
    el.style.opacity = '';
  };
  // inView のコールバックは start() の try の外で動くので、ここで握る。失敗しても要素は見える状態に戻す
  try {
    const finished: Promise<unknown> = animate(el, keyframes, { duration, delay, ease: EASE }).finished;
    return finished.then(restore, restore);
  } catch {
    restore();
    return Promise.resolve();
  }
}

function playHero() {
  const order = ['img', 'title', 'desc', 'btn'];
  const items = order.flatMap((name) => all(`[data-hero="${name}"]`));
  items.forEach((el, i) => {
    const isImg = el.dataset.hero === 'img';
    const keyframes = isImg
      ? { opacity: [0, 1], transform: ['translateY(12px) scale(0.96)', 'none'] }
      : { opacity: [0, 1], transform: ['translateY(16px)', 'none'] };
    reveal(el, keyframes, 0.1 + i * 0.12);
  });

  // 足あとはペンタ側（右＝最後）から左へ1つずつ。transform は動かさない（rotate を保つ）
  const paws = all('[data-hero="paw"]');
  paws.forEach((el, i) => {
    reveal(el, { opacity: [0, 1] }, 0.6 + (paws.length - 1 - i) * 0.15, 0.4);
  });
}

/**
 * 親がグリッドなら、列番号 × 0.08s（最大 0.24s）の遅れを返す。
 * 列数は gridTemplateColumns から、列番号は実際の位置から求める
 * （最終行を 2・3 列目に置く中央寄せでも、列番号が狂わない）。
 */
function columnDelay(el: El): number {
  const parent = el.parentElement;
  if (!parent) return 0;
  const style = getComputedStyle(parent);
  if (style.display !== 'grid') return 0;
  const tracks = style.gridTemplateColumns.split(' ').filter(Boolean);
  const cols = tracks.length;
  if (cols <= 1) return 0;
  const first = parent.firstElementChild as HTMLElement | null;
  if (!first) return 0;
  const trackWidth = parseFloat(tracks[0]);
  const gap = parseFloat(style.columnGap) || 0;
  return columnDelaySeconds(columnIndex(el.offsetLeft, first.offsetLeft, trackWidth, gap, cols));
}

function setupScrollReveal() {
  const addMemberHover = createMemberHover();
  all('[data-reveal]').forEach((el) => {
    const isCard = el.dataset.reveal === 'card';
    const stop = inView(
      el,
      () => {
        stop();
        const delay = isCard
          ? el.matches('.principle, .product-card, .member-card')
            ? columnDelay(el)
            : 0
          : Number(el.dataset.revealDelay ?? 0) || 0;
        const done = reveal(
          el,
          { opacity: [0, 1], transform: [`translateY(${isCard ? 20 : 16}px)`, 'none'] },
          delay,
        );
        // 社員カードは、出現が終わってからホバーを登録する（transform の取り合い防止）
        if (el.classList.contains('member-card')) {
          done.then(() => addMemberHover(el));
        }
        // leave 用の戻り値は返さない
      },
      { amount: 0.2, margin: '0px 0px -8% 0px' },
    );
  });
}

/** 社員カードのホバー（マウスのある環境だけ。hover() がタッチを除外する）。影の値は CSS 変数から取る。 */
function createMemberHover() {
  const rootStyle = getComputedStyle(document.documentElement);
  const shadow = rootStyle.getPropertyValue('--shadow-card').trim();
  const shadowHover = rootStyle.getPropertyValue('--shadow-card-hover').trim();

  return (card: El) => {
    const img = card.querySelector<El>('.member-card__img img');
    // 注意：離れたあと inline に transform:none が残るため、将来 CSS でカードや画像に transform を足しても負ける
    hover(card, () => {
      try {
        animate(card, { transform: 'translateY(-4px)', boxShadow: shadowHover }, { duration: 0.2, ease: 'easeOut' });
        if (img) animate(img, { transform: 'scale(1.04)' }, { duration: 0.3, ease: 'easeOut' });
      } catch {
        // 見た目だけの動きなので失敗しても何もしない
      }
      return () => {
        try {
          animate(card, { transform: 'none', boxShadow: shadow }, { duration: 0.2, ease: 'easeOut' });
          if (img) animate(img, { transform: 'none' }, { duration: 0.3, ease: 'easeOut' });
        } catch {
          // 同上
        }
      };
    });
  };
}

function start() {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce) return; // 動きなし。何も呼ばない
  // 保険のタイマーが先に働いて js-motion が外れていたら（読み込みが遅かった）、もう表示済みなので動きは付けない。
  // 今から隠して出し直すと、一度見えたものが消えてまた出る「ちらつき」になる
  if (!document.documentElement.classList.contains('js-motion')) return;
  // 読み込めたので、js-motion を外す保険のタイマーは止める
  clearTimeout(window.__jsMotionTimer);
  try {
    playHero();
    setupScrollReveal();
  } catch {
    // 失敗したら隠すのをやめて、全部表示に戻す
    document.documentElement.classList.remove('js-motion');
  }
}

start();
