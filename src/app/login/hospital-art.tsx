/** Decorative vector drawn from simple building and garden shapes. */
export function HospitalArt() {
  return (
    <div
      aria-hidden="true"
      className="relative hidden overflow-hidden rounded-[28px] bg-lavender lg:grid lg:place-items-center"
      style={{
        backgroundImage: "radial-gradient(#dedbef 1px, transparent 1px)",
        backgroundSize: "22px 22px",
      }}
    >
      <svg
        className="w-[96%] max-w-[820px]"
        viewBox="0 0 660 600"
        fill="none"
        stroke="#1c1c1e"
        strokeWidth="2.8"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        <defs>
          <g id="window">
            <rect width="32" height="40" rx="3" fill="#c3faf5" />
            <path d="M0 13h32M16 13v27" />
          </g>
          <g id="tree">
            <path fill="#0fbcb0" d="M0 0C-56 0-22-105 0-105S56 0 0 0Z" />
            <path d="M0 26v-94M0-23l-13-13M0-42l10-11" />
          </g>
          <g id="cloud">
            <path
              fill="white"
              d="M0 0c0-13 11-22 26-21 5-30 55-35 62 1 16-7 30 5 30 20Z"
            />
          </g>
          <g id="spark" fill="#ffd02f">
            <path d="M0-20Q1 0 16 0Q1 1 0 20Q-1 1-16 0Q-1-1 0-20Z" />
          </g>
        </defs>
        <circle cx="453" cy="157" r="78" fill="#ffd02f" />
        <use href="#cloud" x="436" y="171" />
        <use href="#cloud" transform="translate(122 182) scale(.88)" />
        <path d="M259 102q9 0 14 10 4-10 14-10m-66 26q8 0 12 8 4-8 12-8" />
        <use href="#spark" x="107" y="229" />
        <use href="#spark" x="555" y="273" />
        <ellipse
          cx="330"
          cy="466"
          rx="271"
          ry="33"
          fill="#1c1c1e"
          opacity=".09"
          stroke="none"
        />
        <path d="M56 456h549M100 469h61m372 0h33M83 469h5" />
        <rect x="121" y="288" width="420" height="168" fill="#fde0f0" />
        <rect x="114" y="275" width="434" height="16" rx="3" fill="#ff9999" />
        <path d="M121 301h420" strokeWidth="8" opacity=".14" />
        {[153, 208, 422, 477].flatMap((x) =>
          [317, 382].map((y) => (
            <use key={x + "-" + y} href="#window" x={x} y={y} />
          )),
        )}
        <path d="M246 193h191v263H246Z" fill="#ffdda7" />
        <path d="M237 193h182v263H237Z" fill="#fff" />
        <path d="M237 203h200" strokeWidth="12" opacity=".15" />
        <rect x="229" y="177" width="216" height="20" rx="4" fill="#ffd02f" />
        <rect x="278" y="151" width="101" height="26" rx="4" fill="#fff" />
        <path
          d="M318 216h20v20h20v20h-20v20h-20v-20h-20v-20h20Z"
          fill="#ff9999"
        />
        {[258, 294, 330, 366].map((x) => (
          <use key={x} href="#window" x={x} y={299} />
        ))}
        <path d="M276 375h104v81H276z" fill="#c3faf5" />
        <path d="M328 375v81m-9-39v12m18-12v12M276 396h104" />
        <path fill="#ffd02f" d="M248 377l13-19h134l13 19v8H248Z" />
        <path d="M249 377h158" />
        <path d="M265 385v71m126-71v71" strokeWidth="5" />
        <path fill="white" d="M276 456l-55 47h214l-55-47Z" />
        <path d="M262 469h132m-150 15h168" />
        <use href="#tree" transform="translate(107 423) scale(1.25)" />
        <use href="#tree" transform="translate(548 423) scale(1.25)" />
        <path
          fill="#c3faf5"
          d="M69 456c0-16 17-25 29-17 8-30 46-29 52-1 17-15 37-1 37 18ZM475 456c-1-21 15-29 32-21 8-27 45-24 50 3 12-11 34-1 34 18Z"
        />
        <use href="#spark" transform="translate(183 508) scale(.65)" />
      </svg>
    </div>
  );
}
