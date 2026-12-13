/**
 * 高频指针与陀螺仪归一化坐标（NDC: -1..1）
 * 脱离 React/Zustand 订阅，避免每帧 pointermove / deviceorientation 触发组件树重渲染与对象 GC。
 */
export const pointerNdcRef = { x: 0, y: 0 };

export function setPointerNdcFast(x: number, y: number): void {
  pointerNdcRef.x = x;
  pointerNdcRef.y = y;
}
