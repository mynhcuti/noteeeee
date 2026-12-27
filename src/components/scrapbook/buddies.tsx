type Mood =
  | "mail"
  | "sleep"
  | "party"
  | "sad"
  | "wait"
  | "camera"
  | "gift"
  | "morning";

export function Buddies({
  mood = "mail",
  className = "",
}: {
  mood?: Mood;
  className?: string;
}) {
  const sleep = mood === "sleep";
  const happy = ["party", "morning", "gift"].includes(mood);
  return (
    <svg
      viewBox="0 0 360 210"
      aria-hidden="true"
      className={"buddies " + className}
      fill="#fffaf1"
      stroke="#613e36"
      strokeWidth="3.5"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <ellipse
        cx="180"
        cy="188"
        rx="138"
        ry="12"
        fill="#ac625a"
        opacity=".14"
        stroke="none"
      />
      <g strokeWidth="2.5">
        <path
          fill="#ff98ad"
          d="M181 45C129 19 173 0 181 22C197 -1 225 28 181 45Z"
        />
        <path
          fill="#ffcf66"
          d="M40 39Q40 52 51 54Q40 56 40 69Q38 56 28 54Q38 52 40 39M318 91Q319 105 331 107Q318 110 318 122Q316 110 306 107Q317 104 318 91"
        />
        <path
          stroke="#d68171"
          d="m137 23 -6 -9m-6 21 -10 -3m108 -5 6 -10m4 20 11 -4"
        />
      </g>
      <path
        d="M87 174C41 194 23 147 43 146Q52 145 55 157Q61 167 82 156M278 174C341 196 346 139 324 139Q315 139 313 152Q311 165 280 154"
        fill="#f5b270"
      />
      <path d="M79 129Q47 192 88 190H155Q191 190 166 130M197 130Q167 191 208 190H275Q310 190 277 128" />
      <path
        d="M78 134L100 169L159 135M205 135L255 166L279 129"
        fill="#ff93a7"
      />
      <g transform="rotate(7 120 100)">
        <path d="M49 100Q47 47 116 45Q178 40 185 95C201 166 34 169 49 100Z" />
        <path
          fill="#be8057"
          d="M84 52C81 25 37 59 35 99C35 132 68 122 70 99ZM154 52C169 34 197 65 198 98Q195 123 176 103Z"
        />
        <path
          fill="#ffe2bb"
          stroke="none"
          d="M109 102Q125 82 140 102Q158 132 124 132Q91 131 109 102"
        />
        <path d="M117 102Q124 98 131 102Q124 115 117 102" fill="#613e36" />
        <path fill="none" d="M124 108v5q-7 9 -13 1m13 -1q7 9 13 1" />
      </g>
      <g transform="rotate(-7 236 100)">
        <path d="M178 96Q177 71 184 37Q187 27 218 50Q235 46 253 51Q282 25 286 39L294 93C312 158 160 166 178 96Z" />
        <path
          fill="#efa767"
          stroke="none"
          d="M181 84L186 39Q188 33 217 52L232 51Q225 89 181 84"
        />
        <path
          fill="#78635c"
          stroke="none"
          d="M251 53L281 39L291 83Q265 85 251 53"
        />
        <path
          fill="#fcaaad"
          stroke="none"
          d="M190 63L192 45L206 57M263 57L279 45L281 64"
        />
        <path
          d="M225 108q5 8 10 0q6 8 11 0M187 107l-17 -3m18 11 -16 4m113 -12 17 -4m-17 12 16 4"
          fill="none"
        />
        <path d="M232 101h6l-3 3Z" fill="#613e36" />
      </g>
      {[122, 235].map((x, i) => (
        <g key={x} transform={`translate(${x} 94) rotate(${i ? -7 : 7})`}>
          {[-1, 1].map((k) => (
            <g key={k} transform={`scale(${k} 1)`}>
              <ellipse
                cx="38"
                cy="16"
                rx="10"
                ry="5"
                stroke="none"
                fill="#ffa4a0"
              />
              {sleep || happy ? (
                <path
                  d={happy ? "M17 2q6 -10 12 0" : "M17 0q6 7 12 0"}
                  fill="none"
                />
              ) : (
                <>
                  <ellipse
                    cx="23"
                    cy="0"
                    rx="4.7"
                    ry="6.5"
                    stroke="none"
                    fill="#4b312e"
                  />
                  <circle cx="22" cy="-2" r="1.7" stroke="none" />
                </>
              )}
              {mood === "sad" && (
                <path
                  d="M23 8q-9 14 0 14t0 -14"
                  fill="#badaee"
                  strokeWidth="1"
                />
              )}
            </g>
          ))}
        </g>
      ))}
      {sleep ? (
        <path d="M66 152Q181 165 293 152L298 190H62Z" fill="#baaade" />
      ) : mood === "camera" ? (
        <g>
          <rect x="138" y="141" width="84" height="50" rx="10" fill="#94c6bf" />
          <circle cx="180" cy="166" r="17" />
          <circle cx="180" cy="166" r="10" fill="#755962" />
          <path d="M148 150h8" />
        </g>
      ) : mood === "gift" ? (
        <g fill="#ffb8c5">
          <path d="M146 146h70v44h-70zM178 146q-34 -23 -28 -4l30 5q34 -23 29 -5Z" />
          <path d="M181 147v42" strokeWidth="8" />
        </g>
      ) : (
        <g className="love-mail">
          <rect x="134" y="138" width="92" height="54" rx="6" fill="#ffced5" />
          <path d="M136 141L180 172L224 141M137 189L165 163M223 189L196 163" />
          <path
            fill="#f86d89"
            d="M180 178C150 160 175 149 180 161C189 148 208 161 180 178Z"
          />
        </g>
      )}
      <path d="M119 160q15 -22 27 -8t-18 23M241 160q-15 -22 -27 -8t18 23" />
    </svg>
  );
}
