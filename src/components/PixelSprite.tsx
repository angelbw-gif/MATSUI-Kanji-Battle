import type { PixelAvatarConfig } from '../shared/types.ts';

interface PixelSpriteProps {
  config: PixelAvatarConfig;
  size?: number;
  pose?: 'idle' | 'attack' | 'hit';
  flipX?: boolean;
  className?: string;
}

export function PixelSprite({
  config,
  size = 72,
  pose = 'idle',
  flipX = false,
  className = '',
}: PixelSpriteProps) {
  const poseClass =
    pose === 'attack'
      ? 'animate-sprite-slash'
      : pose === 'hit'
        ? 'animate-sprite-hit'
        : 'animate-sprite-bob';

  const {
    skinTone,
    hairStyle,
    hairColor,
    outfitStyle = 'varsity',
    outfitColor,
    accessory,
  } = config;

  return (
    <div
      className={`inline-flex items-center justify-center select-none ${poseClass} ${className}`}
      style={{ width: size, height: size }}
    >
      <svg
        viewBox="0 0 24 24"
        width={size}
        height={size}
        shapeRendering="crispEdges"
        style={{ transform: flipX ? 'scaleX(-1)' : undefined }}
        aria-hidden="true"
      >
        {/* Ground pixel shadow */}
        <rect x="6" y="21" width="12" height="2" fill="rgba(59,35,20,0.18)" />

        {/* Back hair for long / ponytail */}
        {hairStyle === 'ponytail' && (
          <>
            <rect x="3" y="6" width="3" height="6" fill={hairColor} />
            <rect x="2" y="10" width="2" height="4" fill={hairColor} />
          </>
        )}

        {/* Legs / Shoes */}
        <rect x="8" y="18" width="3" height="3" fill="#33415C" />
        <rect x="13" y="18" width="3" height="3" fill="#33415C" />
        <rect x="7" y="20" width="4" height="2" fill="#1E293B" />
        <rect x="13" y="20" width="4" height="2" fill="#1E293B" />

        {/* Cloak back silhouette */}
        {outfitStyle === 'cloak' && (
          <>
            <rect x="5" y="13" width="14" height="7" fill={outfitColor} opacity="0.88" />
            <rect x="6" y="19" width="12" height="1" fill="#1E293B" />
          </>
        )}

        {/* Torso / Outfit */}
        <rect x="7" y="13" width="10" height="6" fill={outfitColor} />
        <rect x="6" y="13" width="1" height="5" fill="#1E293B" />
        <rect x="17" y="13" width="1" height="5" fill="#1E293B" />

        {/* Outfit style details */}
        {outfitStyle === 'varsity' && (
          <>
            <rect x="10" y="13" width="4" height="2" fill="#FFFFFF" />
            <rect x="11" y="15" width="2" height="4" fill="#FFFFFF" opacity="0.7" />
          </>
        )}
        {outfitStyle === 'blazer' && (
          <>
            <rect x="9" y="13" width="6" height="2" fill="#FFFFFF" />
            <rect x="11" y="14" width="2" height="4" fill="#EA580C" />
          </>
        )}
        {outfitStyle === 'hoodie' && (
          <>
            <rect x="9" y="14" width="6" height="3" fill="#FFFFFF" opacity="0.25" />
            <rect x="10" y="13" width="1" height="3" fill="#FFFFFF" />
            <rect x="13" y="13" width="1" height="3" fill="#FFFFFF" />
          </>
        )}
        {outfitStyle === 'cloak' && (
          <>
            <rect x="9" y="13" width="6" height="1" fill="#F59E0B" />
            <rect x="11" y="14" width="2" height="1" fill="#FEF3C7" />
          </>
        )}

        {/* Arms */}
        <rect x="5" y="13" width="2" height="4" fill={outfitColor} />
        <rect x="17" y="13" width="2" height="4" fill={outfitColor} />
        <rect x="5" y="17" width="2" height="1" fill={skinTone} />
        <rect x="17" y="17" width="2" height="1" fill={skinTone} />

        {/* Head outline & Face */}
        <rect x="7" y="4" width="10" height="9" fill={skinTone} />
        <rect x="6" y="5" width="1" height="7" fill="#1E293B" />
        <rect x="17" y="5" width="1" height="7" fill="#1E293B" />
        <rect x="7" y="12" width="10" height="1" fill="#1E293B" />

        {/* Eyes & Blush */}
        <rect x="9" y="8" width="2" height="2" fill="#1E293B" />
        <rect x="13" y="8" width="2" height="2" fill="#1E293B" />
        <rect x="9" y="8" width="1" height="1" fill="#FFFFFF" />
        <rect x="13" y="8" width="1" height="1" fill="#FFFFFF" />
        <rect x="8" y="10" width="2" height="1" fill="#FDA4AF" />
        <rect x="14" y="10" width="2" height="1" fill="#FDA4AF" />

        {/* Hair Styles (Universal & Unisex) */}
        {hairStyle === 'short_neat' && (
          <>
            <rect x="6" y="3" width="12" height="3" fill={hairColor} />
            <rect x="6" y="5" width="2" height="3" fill={hairColor} />
            <rect x="16" y="5" width="2" height="3" fill={hairColor} />
            <rect x="8" y="5" width="5" height="1" fill={hairColor} />
          </>
        )}
        {hairStyle === 'bob' && (
          <>
            <rect x="6" y="3" width="12" height="3" fill={hairColor} />
            <rect x="6" y="5" width="2" height="7" fill={hairColor} />
            <rect x="16" y="5" width="2" height="7" fill={hairColor} />
            <rect x="8" y="5" width="8" height="1" fill={hairColor} />
          </>
        )}
        {hairStyle === 'spiky' && (
          <>
            <rect x="7" y="2" width="2" height="3" fill={hairColor} />
            <rect x="10" y="1" width="3" height="4" fill={hairColor} />
            <rect x="14" y="2" width="3" height="3" fill={hairColor} />
            <rect x="6" y="4" width="12" height="2" fill={hairColor} />
          </>
        )}
        {hairStyle === 'wavy' && (
          <>
            <rect x="6" y="3" width="12" height="3" fill={hairColor} />
            <rect x="5" y="5" width="2" height="6" fill={hairColor} />
            <rect x="17" y="5" width="2" height="6" fill={hairColor} />
            <rect x="6" y="9" width="2" height="3" fill={hairColor} />
            <rect x="16" y="9" width="2" height="3" fill={hairColor} />
            <rect x="8" y="5" width="7" height="1" fill={hairColor} />
          </>
        )}
        {hairStyle === 'long' && (
          <>
            <rect x="6" y="3" width="12" height="3" fill={hairColor} />
            <rect x="5" y="5" width="2" height="10" fill={hairColor} />
            <rect x="17" y="5" width="2" height="10" fill={hairColor} />
            <rect x="8" y="5" width="8" height="1" fill={hairColor} />
          </>
        )}
        {hairStyle === 'bun' && (
          <>
            <rect x="10" y="1" width="4" height="2" fill={hairColor} />
            <rect x="6" y="3" width="12" height="3" fill={hairColor} />
            <rect x="6" y="5" width="2" height="4" fill={hairColor} />
            <rect x="16" y="5" width="2" height="4" fill={hairColor} />
          </>
        )}
        {hairStyle === 'ponytail' && (
          <>
            <rect x="6" y="3" width="12" height="3" fill={hairColor} />
            <rect x="6" y="5" width="2" height="4" fill={hairColor} />
            <rect x="16" y="5" width="2" height="4" fill={hairColor} />
            <rect x="8" y="5" width="6" height="1" fill={hairColor} />
          </>
        )}
        {hairStyle === 'curly' && (
          <>
            <rect x="6" y="2" width="12" height="4" fill={hairColor} />
            <rect x="5" y="4" width="2" height="6" fill={hairColor} />
            <rect x="17" y="4" width="2" height="6" fill={hairColor} />
            <rect x="8" y="1" width="3" height="2" fill={hairColor} />
            <rect x="13" y="1" width="3" height="2" fill={hairColor} />
          </>
        )}
        {hairStyle === 'hoodie' && (
          <>
            <rect x="5" y="3" width="14" height="3" fill={outfitColor} />
            <rect x="5" y="5" width="2" height="8" fill={outfitColor} />
            <rect x="17" y="5" width="2" height="8" fill={outfitColor} />
            <rect x="7" y="5" width="10" height="2" fill={hairColor} />
          </>
        )}

        {/* Universal & Unisex Accessories */}
        {accessory === 'headphones' && (
          <>
            <rect x="6" y="2" width="12" height="1" fill="#F97316" />
            <rect x="4" y="6" width="2" height="5" fill="#EA580C" />
            <rect x="18" y="6" width="2" height="5" fill="#EA580C" />
          </>
        )}
        {accessory === 'beret' && (
          <>
            <rect x="7" y="1" width="10" height="2" fill="#F59E0B" />
            <rect x="11" y="0" width="2" height="1" fill="#B45309" />
            <rect x="6" y="3" width="11" height="1" fill="#D97706" />
          </>
        )}
        {accessory === 'cap' && (
          <>
            <rect x="6" y="2" width="12" height="2" fill="#EA580C" />
            <rect x="6" y="4" width="14" height="1" fill="#C2410C" />
          </>
        )}
        {accessory === 'beanie' && (
          <>
            <rect x="7" y="1" width="10" height="2" fill="#6D28D9" />
            <rect x="6" y="3" width="12" height="2" fill="#8B5CF6" />
            <rect x="11" y="0" width="2" height="1" fill="#DDD6FE" />
          </>
        )}
        {accessory === 'glasses' && (
          <>
            <rect x="8" y="7" width="4" height="3" fill="none" stroke="#1E293B" strokeWidth="1" />
            <rect x="12" y="7" width="4" height="3" fill="none" stroke="#1E293B" strokeWidth="1" />
            <rect x="11" y="8" width="2" height="1" fill="#1E293B" />
          </>
        )}
        {accessory === 'visor' && (
          <>
            <rect x="7" y="7" width="10" height="3" fill="#38BDF8" opacity="0.85" />
            <rect x="6" y="8" width="12" height="1" fill="#0284C7" />
          </>
        )}
        {accessory === 'scarf' && (
          <>
            <rect x="7" y="12" width="10" height="2" fill="#EA580C" />
            <rect x="13" y="14" width="3" height="4" fill="#C2410C" />
          </>
        )}
        {accessory === 'lightstick' && (
          <>
            <rect x="19" y="12" width="2" height="5" fill="#FFFFFF" />
            <rect x="18" y="9" width="4" height="3" fill="#FB923C" />
            <rect x="19" y="10" width="2" height="1" fill="#FFF7ED" />
          </>
        )}
        {accessory === 'headband' && (
          <>
            <rect x="6" y="5" width="12" height="2" fill="#E11D48" />
            <rect x="18" y="5" width="2" height="3" fill="#E11D48" />
          </>
        )}
      </svg>
    </div>
  );
}
