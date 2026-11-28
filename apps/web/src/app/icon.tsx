import { ImageResponse } from 'next/og';

/** Ícones do PWA gerados no build: /icon/192 e /icon/512. */
export function generateImageMetadata() {
  return [192, 512].map((tamanho) => ({
    id: String(tamanho),
    size: { width: tamanho, height: tamanho },
    contentType: 'image/png',
  }));
}

export default async function Icone({ id }: { id: Promise<string | number> }) {
  const tamanho = Number(await id);
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#047857',
        color: 'white',
        fontSize: tamanho * 0.55,
        fontWeight: 700,
        borderRadius: tamanho * 0.2,
      }}
    >
      R
    </div>,
    { width: tamanho, height: tamanho },
  );
}
