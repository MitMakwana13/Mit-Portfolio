/*
  Turns any photo into a two-drum riso print: a blue plate for the tones,
  and a pink plate for the darkest areas, knocked slightly out of register.
*/
export default function RisoFilter() {
  return (
    <svg width="0" height="0" aria-hidden="true" focusable="false" style={{ position: 'absolute' }}>
      <defs>
        <filter id="riso" colorInterpolationFilters="sRGB" x="-5%" y="-5%" width="110%" height="110%">
          <feColorMatrix type="saturate" values="0" result="grey" />
          <feComponentTransfer in="grey" result="grey2">
            <feFuncR type="gamma" amplitude="1" exponent="1.25" offset="0" />
            <feFuncG type="gamma" amplitude="1" exponent="1.25" offset="0" />
            <feFuncB type="gamma" amplitude="1" exponent="1.25" offset="0" />
          </feComponentTransfer>
          {/* Blue drum: dark tones print blue, light tones stay paper. */}
          <feComponentTransfer in="grey2" result="blue">
            <feFuncR type="table" tableValues="0.188 0.945" />
            <feFuncG type="table" tableValues="0.286 0.941" />
            <feFuncB type="table" tableValues="0.878 0.925" />
          </feComponentTransfer>
          {/* Pink drum: only the deepest shadows and the mid tones get a hit of pink. */}
          <feComponentTransfer in="grey2" result="pinkPlate">
            <feFuncR type="table" tableValues="1 1 1 1" />
            <feFuncG type="table" tableValues="0.31 0.6 1 1" />
            <feFuncB type="table" tableValues="0.64 0.8 1 1" />
          </feComponentTransfer>
          <feOffset in="pinkPlate" dx="5" dy="4" result="pink" />
          <feBlend in="blue" in2="pink" mode="multiply" />
        </filter>

        {/* Knockout print for dark images: blue flood, highlights picked out in pink. */}
        <filter id="riso-dark" colorInterpolationFilters="sRGB" x="-5%" y="-5%" width="110%" height="110%">
          <feColorMatrix type="saturate" values="0" result="grey" />
          <feComponentTransfer in="grey" result="lift">
            <feFuncR type="gamma" amplitude="1.6" exponent="0.7" offset="0" />
            <feFuncG type="gamma" amplitude="1.6" exponent="0.7" offset="0" />
            <feFuncB type="gamma" amplitude="1.6" exponent="0.7" offset="0" />
          </feComponentTransfer>
          <feComponentTransfer in="lift" result="blue">
            <feFuncR type="table" tableValues="0.188 0.35 0.945" />
            <feFuncG type="table" tableValues="0.286 0.42 0.941" />
            <feFuncB type="table" tableValues="0.878 0.9 0.925" />
          </feComponentTransfer>
          <feComponentTransfer in="lift" result="pinkPlate">
            <feFuncR type="table" tableValues="1 1 1" />
            <feFuncG type="table" tableValues="1 0.55 0.31" />
            <feFuncB type="table" tableValues="1 0.75 0.64" />
          </feComponentTransfer>
          <feOffset in="pinkPlate" dx="4" dy="3" result="pink" />
          <feBlend in="blue" in2="pink" mode="multiply" />
        </filter>
      </defs>
    </svg>
  );
}
