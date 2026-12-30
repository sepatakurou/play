// 決まった数：時間の刻み、ボールとくつの大きさ、骨の長さ、コートの寸法
(() => {
  'use strict';

  const HZ = 240;
  const DT = 1 / HZ;
  const G = 9.81;
  const R = 0.067;

  // ボール半径（周囲42cm）と空気抵抗（175g の編みボール）
  const BR = 0.022;
  const FR = 0.045;
  const HEEL = -0.045;
  const TOE = 0.135;
  const AX = 0.045;
  const ANK = AX + FR;

  // シューズのカプセル、頭の球
  const HR = 0.1;
  const THIGH = 0.44;
  const SHIN = 0.43;
  const REACH = 0.862;
  const FULL = 0.8699;
  const HIPW = 0.09;
  const ARM = 0.285;
  const FORE = 0.27;
  const TH = 0.066;
  const CL = 6.7;
  const CW = 3.05;
  const NETD = 0.7;

  // コート半分の長さと幅、ネットの丈、サーブサークルの中心
  const SERVE_X = 4.25;

  // これより離れていたらボールは絶対に動かさない
  const MAX_GAP = 0.03;
  const netTop = z => 1.52 + 0.03 * Math.min(1, (z / CW) ** 2);

  Object.assign(Takraw, {
    HZ,
    DT,
    G,
    R,
    BR,
    FR,
    HEEL,
    TOE,
    AX,
    ANK,
    HR,
    THIGH,
    SHIN,
    REACH,
    FULL,
    HIPW,
    ARM,
    FORE,
    TH,
    CL,
    CW,
    NETD,
    SERVE_X,
    MAX_GAP,
    netTop,
  });
})();
