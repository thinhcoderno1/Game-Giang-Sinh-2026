/** Props chung cho bảng chơi của mọi engine. Bảng chỉ hiển thị + phát sinh state mới; KHÔNG tự quyết định thắng. */
export interface BoardProps<P> {
  publicData: P;
  state: number[];
  /** Gọi khi người chơi thao tác. `cell` = ô vừa tác động (để phát âm thanh / hiệu ứng). */
  onChange: (next: number[], meta: { cell: number }) => void;
  disabled: boolean;
  reducedMotion: boolean;
  /** true khi server đã xác nhận thắng (hiệu ứng ăn mừng) */
  solved: boolean;
}
