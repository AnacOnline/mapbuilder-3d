import { Box, Shuffle } from "lucide-react";

/**
 * Hero illustration: a self-contained topographic map drawn with SVG.
 * No external images or libraries — keeps the landing fast and crisp.
 */
export function TerrainArtwork() {
  return (
    <div
      className="terrain-art"
      role="img"
      aria-label="Topographic island map preview with contour rings, rivers, a snow-capped highland and a compass rose."
    >
      <div className="terrain-art__halo" aria-hidden="true" />

      <div className="terrain-art__window">
        <div className="terrain-art__topbar" aria-hidden="true">
          <div className="terrain-art__dots">
            <span className="terrain-art__dot" />
            <span className="terrain-art__dot" />
            <span className="terrain-art__dot" />
          </div>
          <span className="terrain-art__file">atlas-01 / highlands.map</span>
          <span className="terrain-art__live">
            <span className="pulse-dot" />
            Live preview
          </span>
        </div>

        <svg
          className="terrain-art__svg"
          viewBox="0 0 600 460"
          aria-hidden="true"
          focusable="false"
        >
          <defs>
            <linearGradient
              id="ta-sea"
              x1="0"
              y1="0"
              x2="600"
              y2="460"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0" stopColor="#0F3438" />
              <stop offset="0.55" stopColor="#0C282C" />
              <stop offset="1" stopColor="#081C20" />
            </linearGradient>

            <radialGradient
              id="ta-light"
              cx="0"
              cy="0"
              r="1"
              gradientUnits="userSpaceOnUse"
              gradientTransform="translate(330 212) rotate(90) scale(290 290)"
            >
              <stop offset="0" stopColor="#3F8D73" stopOpacity="0.4" />
              <stop offset="1" stopColor="#0C282C" stopOpacity="0" />
            </radialGradient>

            <linearGradient
              id="ta-land"
              x1="140"
              y1="150"
              x2="470"
              y2="380"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0" stopColor="#225542" />
              <stop offset="1" stopColor="#123125" />
            </linearGradient>

            <pattern
              id="ta-grid"
              width="40"
              height="40"
              patternUnits="userSpaceOnUse"
            >
              <path
                d="M40 0H0V40"
                fill="none"
                stroke="#EAF5EF"
                strokeOpacity="0.045"
                strokeWidth="1"
              />
            </pattern>
          </defs>

          {/* Sea + drafting grid */}
          <rect width="600" height="460" fill="url(#ta-sea)" />
          <rect width="600" height="460" fill="url(#ta-grid)" />
          <rect width="600" height="460" fill="url(#ta-light)" />

          {/* Bathymetric rings */}
          <g fill="none" stroke="#7AD9D2" strokeWidth="1.2">
            <path
              d="M 32 260 C 28 164 96 76 204 62 C 288 28 400 40 478 92 C 568 146 592 266 548 350 C 504 434 398 456 290 446 C 180 456 72 396 32 302 Z"
              strokeOpacity="0.1"
            />
            <path
              d="M 58 260 C 56 174 116 96 212 82 C 288 52 388 62 458 106 C 538 154 562 260 522 336 C 482 410 388 430 290 422 C 192 432 96 380 58 300 Z"
              strokeOpacity="0.17"
            />
          </g>

          {/* Island shadow + base */}
          <path
            d="M 108 268 C 104 226 130 182 176 162 C 208 130 264 118 308 136 C 348 118 408 130 440 162 C 486 168 518 208 512 252 C 526 296 494 344 448 360 C 416 394 356 408 306 390 C 262 404 204 390 172 358 C 136 342 114 308 108 268 Z"
            fill="#04100D"
            fillOpacity="0.45"
          />
          <path
            d="M 108 258 C 104 216 130 172 176 152 C 208 120 264 108 308 126 C 348 108 408 120 440 152 C 486 158 518 198 512 242 C 526 286 494 334 448 350 C 416 384 356 398 306 380 C 262 394 204 380 172 348 C 136 332 114 298 108 258 Z"
            fill="url(#ta-land)"
            stroke="#7AD9D2"
            strokeOpacity="0.28"
            strokeWidth="1.6"
          />

          {/* Contour rings climbing toward the snowfield */}
          <path
            d="M 130 256 C 128 220 152 184 192 166 C 222 138 272 128 316 144 C 352 130 402 140 432 168 C 470 178 492 212 484 250 C 494 286 468 322 430 334 C 402 360 354 370 312 354 C 272 366 224 354 196 328 C 162 312 136 286 130 256 Z"
            fill="#1B4536"
            stroke="#6FB798"
            strokeOpacity="0.35"
            strokeWidth="1.4"
          />
          <path
            d="M 158 254 C 158 222 178 192 212 178 C 238 154 280 146 318 160 C 350 148 392 158 418 182 C 446 190 464 216 458 248 C 464 278 442 304 410 314 C 386 336 350 344 314 332 C 280 342 240 332 218 310 C 188 296 164 278 158 254 Z"
            fill="#245340"
            stroke="#84C6A9"
            strokeOpacity="0.45"
            strokeWidth="1.4"
          />
          <path
            d="M 194 250 C 194 224 210 200 238 188 C 260 170 294 164 322 176 C 348 166 380 174 400 194 C 422 202 436 222 430 248 C 434 272 418 292 392 302 C 372 320 342 326 314 316 C 288 324 256 316 238 298 C 214 286 196 270 194 250 Z"
            fill="#336D54"
            stroke="#9AD2B8"
            strokeOpacity="0.5"
            strokeWidth="1.4"
          />
          <path
            d="M 236 244 C 236 224 250 206 272 196 C 290 182 316 180 338 190 C 358 184 382 192 396 208 C 412 216 420 232 414 250 C 416 268 402 284 382 292 C 366 306 342 310 320 302 C 298 308 274 300 258 286 C 242 274 234 260 236 244 Z"
            fill="#468467"
            stroke="#B4DDC9"
            strokeOpacity="0.55"
            strokeWidth="1.4"
          />

          {/* Snowfield */}
          <path
            d="M 280 238 C 284 216 304 198 328 202 C 350 204 368 220 364 240 C 360 260 340 274 316 268 C 296 264 278 254 280 238 Z"
            fill="#E9E1CD"
            stroke="#C7B99F"
            strokeWidth="1.2"
          />
          <g fill="none" stroke="#BDAF94" strokeWidth="1.2" strokeLinecap="round">
            <path d="M 298 240 C 314 228 338 226 356 234" />
            <path d="M 308 224 C 322 233 340 236 354 230" strokeOpacity="0.65" />
          </g>

          {/* Rivers flowing from the highlands to the coast */}
          <g
            fill="none"
            stroke="#7AD9D2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path
              d="M 318 270 C 310 290 282 296 266 316 C 252 334 220 344 178 348"
              strokeWidth="5"
            />
            <path
              d="M 300 300 C 318 314 346 320 370 338 C 386 350 412 354 440 348"
              strokeWidth="3"
              strokeOpacity="0.9"
            />
            <path
              d="M 404 246 C 430 260 454 276 486 294"
              strokeWidth="3.2"
              strokeOpacity="0.85"
            />
          </g>

          {/* Peak marker + annotation */}
          <g>
            <circle
              cx="332"
              cy="222"
              r="14"
              fill="none"
              stroke="#253C32"
              strokeWidth="1.4"
              strokeDasharray="3 4"
            />
            <circle
              cx="332"
              cy="222"
              r="3.4"
              fill="#F4AC62"
              stroke="#21372E"
              strokeWidth="1.2"
            />
            <path
              d="M 350 210 L 374 192 L 424 192"
              fill="none"
              stroke="#DCEAE2"
              strokeOpacity="0.5"
              strokeWidth="1"
            />
            <text className="terrain-art__label" x="378" y="185">
              HIGHLANDS
            </text>
            <text
              className="terrain-art__label terrain-art__label--muted"
              x="378"
              y="200"
            >
              PEAK · 2,480 M
            </text>
          </g>

          {/* Compass rose */}
          <g transform="translate(546 58)">
            <circle
              r="19"
              fill="#0B211E"
              fillOpacity="0.75"
              stroke="#EAF5EF"
              strokeOpacity="0.16"
            />
            <path d="M0 -11 L4.5 4 L0 1.2 L-4.5 4 Z" fill="#F4AC62" />
            <path d="M0 11 L-3.5 2.5 L0 4.5 L3.5 2.5 Z" fill="#EAF5EF" fillOpacity="0.35" />
            <text
              className="terrain-art__label terrain-art__label--muted"
              x="0"
              y="-25"
              textAnchor="middle"
            >
              N
            </text>
          </g>

          {/* Scale bar */}
          <g>
            <g
              transform="translate(34 432)"
              fill="none"
              stroke="#DCEAE2"
              strokeOpacity="0.65"
              strokeWidth="1.4"
            >
              <path d="M0 0 H84 M0 -4 V4 M42 -3 V3 M84 -4 V4" />
            </g>
            <text
              className="terrain-art__label terrain-art__label--muted"
              x="34"
              y="422"
            >
              0
            </text>
            <text
              className="terrain-art__label terrain-art__label--muted"
              x="118"
              y="422"
              textAnchor="end"
            >
              4 KM
            </text>
          </g>

          {/* Corner registration marks */}
          <g stroke="#EAF5EF" strokeOpacity="0.2" strokeWidth="1.2">
            <path d="M18 26 H30 M24 20 V32" />
            <path d="M570 428 H582 M576 422 V434" />
          </g>
        </svg>
      </div>

      <div className="terrain-art__chip terrain-art__chip--export" aria-hidden="true">
        <span className="terrain-art__chip-icon terrain-art__chip-icon--teal">
          <Box size={16} strokeWidth={2.2} />
        </span>
        <span className="terrain-art__chip-copy">
          <span className="terrain-art__chip-label">Export</span>
          <span className="terrain-art__chip-value">GLB · OBJ</span>
        </span>
      </div>

      <div className="terrain-art__chip terrain-art__chip--seed" aria-hidden="true">
        <span className="terrain-art__chip-icon">
          <Shuffle size={16} strokeWidth={2.2} />
        </span>
        <span className="terrain-art__chip-copy">
          <span className="terrain-art__chip-label">Seed</span>
          <span className="terrain-art__chip-value terrain-art__chip-value--mono">
            7F3A-2C91
          </span>
        </span>
      </div>
    </div>
  );
}
