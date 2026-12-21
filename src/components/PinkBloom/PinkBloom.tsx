import { useEffect, useState } from 'react';
import { useInView } from '../../hooks/useReveal';
import './PinkBloom.css';

/** The 3D bouquet, served as its own page from public/pink-bloom and shown in a frame. */
export default function PinkBloom() {
  const [ref, inView] = useInView<HTMLDivElement>({ threshold: 0.2 });
  const [loaded, setLoaded] = useState(false);
  const src = `${import.meta.env.BASE_URL}pink-bloom/index.html`;

  useEffect(() => {
    if (inView) setLoaded(true);
  }, [inView]);

  return (
    <section id="pink-bloom" className="chapter pink-bloom reveal" aria-labelledby="pink-bloom-title">
      <div className="pink-bloom__head">
        <h2 id="pink-bloom-title">Pink Bloom</h2>
        <p>A 3D bouquet of roses and lilies. Drag to look around, pinch or scroll to zoom.</p>
      </div>
      <div className="pink-bloom__frame" ref={ref}>
        {loaded && <iframe src={src} title="Pink Bloom 3D bouquet" loading="lazy" allow="fullscreen" />}
      </div>
    </section>
  );
}
