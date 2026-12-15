import useEmblaCarousel from "embla-carousel-react";
import { useEffect, useState } from "react";

interface Props {
  images: string[];
  title: string;
  date: string;
  link: string;
}

export default function PhotoCard({ images, title, date, link }: Props) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const hasMultiple = images.length > 1;

  const [emblaRef, emblaApi] = useEmblaCarousel({
    active: hasMultiple,
    watchDrag: hasMultiple,
  });

  useEffect(() => {
    if (!emblaApi) return;
    const onSelect = () => setSelectedIndex(emblaApi.selectedScrollSnap());
    emblaApi.on("select", onSelect);
    return () => {
      emblaApi.off("select", onSelect);
    };
  }, [emblaApi]);

  return (
    <div className="group block">
      <div className="relative aspect-square overflow-hidden rounded-xl bg-stone-100">
        <div ref={emblaRef} className="h-full overflow-hidden">
          <div className="flex h-full">
            {images.map((src, i) => (
              <a
                key={src}
                href={link}
                target="_blank"
                rel="noreferrer"
                className="h-full min-w-0 shrink-0 basis-full"
                draggable={false}
              >
                <img
                  src={src}
                  alt={title || "Photo"}
                  loading={i === 0 ? "eager" : "lazy"}
                  className="h-full w-full object-cover select-none"
                  draggable={false}
                />
              </a>
            ))}
          </div>
        </div>

        {hasMultiple && (
          <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1.5 drop-shadow-md">
            {images.map((_, i) => (
              <span
                key={i}
                className={`block h-2 w-2 rounded-full transition-all duration-200 ${
                  i === selectedIndex
                    ? "scale-100 bg-white"
                    : "scale-85 bg-white/50"
                }`}
              />
            ))}
          </div>
        )}
      </div>
      <a href={link} target="_blank" rel="noreferrer" className="mt-3 block">
        {title && (
          <p className="line-clamp-2 text-sm leading-snug text-stone-700">
            {title}
          </p>
        )}
        <p className="mt-1 text-sm text-stone-400">{date}</p>
      </a>
    </div>
  );
}
