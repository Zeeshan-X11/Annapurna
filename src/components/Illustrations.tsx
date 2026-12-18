import React from 'react';

/**
 * Editorial ink-line architectural & culinary illustrations
 * tailored to Bengaluru kitchens, transit scooters, and community dining halls.
 */

export const BengaluruSkylineIllustration: React.FC<{ className?: string }> = ({
  className = '',
}) => (
  <svg
    viewBox="0 22 1200 250"
    preserveAspectRatio="xMidYMax slice"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`w-full h-auto select-none ${className}`}
    aria-hidden="true"
  >
    {/* Distant pastel skyline backdrop spanning full x=0..1200 */}
    <path
      d="M0 245 L0 152 L40 152 L40 165 L85 165 L85 130 L130 130 L130 175 L185 175 L185 110 L215 90 L245 110 L245 175 L310 175 L310 150 L365 150 L365 245 Z"
      fill="#EFECE4"
    />
    <path
      d="M780 245 L780 155 L830 155 L830 105 L865 105 L865 140 L925 140 L925 85 L970 85 L970 130 L1035 130 L1035 165 L1140 165 L1140 138 L1200 138 L1200 245 Z"
      fill="#EAF3EE"
    />

    {/* Left Sun & Clouds */}
    <circle cx="195" cy="54" r="20" fill="#FBBF24" />
    <path
      d="M172 68 C172 57 182 49 194 51 C199 42 213 40 222 48 C231 48 238 56 238 66 L248 66 L162 66 Z"
      fill="#FFFFFF"
      stroke="#1A2B26"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />

    {/* Right Cloud */}
    <path
      d="M960 64 C960 54 969 47 979 49 C985 38 1002 36 1011 46 C1019 45 1026 52 1026 62 L1038 62 L948 62 Z"
      fill="#FFFFFF"
      stroke="#1A2B26"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />

    {/* Soft pastel accents behind trees & buildings */}
    <circle cx="385" cy="186" r="28" fill="#139A78" fillOpacity="0.16" />
    <ellipse cx="535" cy="224" rx="52" ry="18" fill="#F7E4DA" fillOpacity="0.7" />
    <circle cx="775" cy="190" r="28" fill="#EA6C53" fillOpacity="0.14" />

    {/* Left Cluster: Kitchens & Neighbourhood Buildings */}
    <g stroke="#1A2B26" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
      <rect x="64" y="122" width="76" height="123" fill="#FFFDF9" />
      <path d="M60 122 L144 122" strokeWidth="2" />
      <rect x="74" y="134" width="14" height="18" fill="#F3EFE7" />
      <rect x="95" y="134" width="14" height="18" fill="#F3EFE7" />
      <rect x="116" y="134" width="14" height="18" fill="#F3EFE7" />
      <rect x="74" y="164" width="14" height="18" fill="#F3EFE7" />
      <rect x="95" y="164" width="14" height="18" fill="#FCF2EC" />
      <rect x="116" y="164" width="14" height="18" fill="#F3EFE7" />
      <path d="M62 198 L142 198 L146 212 L58 212 Z" fill="#EA6C53" />
      <rect x="86" y="212" width="32" height="33" fill="#EFF7F4" />

      <rect x="148" y="148" width="96" height="97" fill="#FFFFFF" />
      <path d="M142 148 L196 112 L250 148 Z" fill="#F5F1E9" />
      <path d="M168 122 L224 122" stroke="#EA6C53" strokeWidth="1.8" />
      <rect x="164" y="164" width="22" height="26" fill="#EFF7F4" />
      <rect x="206" y="164" width="22" height="26" fill="#EFF7F4" />
      <rect x="184" y="206" width="24" height="39" fill="#DCECE5" />
      <rect x="166" y="96" width="16" height="16" fill="#FBBF24" />
      <line x1="170" y1="112" x2="170" y2="122" />
      <line x1="178" y1="112" x2="178" y2="122" />

      <rect x="252" y="168" width="84" height="77" fill="#FFFDF9" />
      <rect x="248" y="160" width="92" height="8" fill="#EFECE4" />
      <rect x="266" y="180" width="16" height="20" fill="#FCF2EC" />
      <rect x="298" y="180" width="16" height="20" fill="#FCF2EC" />
      <rect x="278" y="210" width="24" height="35" fill="#F3EFE7" />

      <path d="M365 245 L365 202" strokeWidth="1.5" />
      <circle cx="365" cy="186" r="21" fill="#139A78" fillOpacity="0.82" />
      <path d="M405 245 L405 210" strokeWidth="1.5" />
      <path d="M391 215 Q405 162 419 215 Z" fill="#1BBF96" fillOpacity="0.72" />

      {/* Far-left corner bakery stall & neem tree anchored to x=0 */}
      <rect x="4" y="182" width="52" height="63" fill="#FFFFFF" />
      <path d="M0 182 L60 182 L56 170 L0 170 Z" fill="#139A78" />
      <rect x="14" y="196" width="28" height="20" fill="#EFF7F4" />
      <path d="M32 245 L32 214" strokeWidth="1.4" />
      <circle cx="32" cy="202" r="15" fill="#139A78" fillOpacity="0.78" />
    </g>

    {/* Center Street: Full-Width Road + Volunteer Scooter & Rescue Van */}
    <g stroke="#1A2B26" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
      <rect x="0" y="245" width="1200" height="27" fill="#EFEAE0" stroke="none" />
      <line x1="0" y1="245" x2="540" y2="245" />
      <line x1="556" y1="245" x2="584" y2="245" />
      <line x1="604" y1="245" x2="1200" y2="245" />
      <line
        x1="0"
        y1="260"
        x2="1200"
        y2="260"
        stroke="#C9C0AF"
        strokeWidth="2"
        strokeDasharray="20 16"
      />

      <circle cx="510" cy="237" r="8" fill="#FFFFFF" />
      <circle cx="548" cy="237" r="8" fill="#FFFFFF" />
      <path d="M510 237 L522 218 L538 218 L546 237" fill="#EA6C53" />
      <path d="M538 218 L534 202 L542 200" />
      <rect x="498" y="206" width="18" height="16" rx="2" fill="#F7E4DA" />
      <line x1="498" y1="214" x2="516" y2="214" />
      <circle cx="527" cy="197" r="5" fill="#FFFFFF" />
      <path d="M526 203 L535 212 L524 222" />

      <rect x="652" y="206" width="54" height="31" rx="3" fill="#FFFFFF" />
      <path d="M686 206 L702 206 L712 220 L712 237 L686 237 Z" fill="#EFF7F4" />
      <rect x="690" y="211" width="14" height="10" fill="#DCECE5" />
      <rect x="660" y="214" width="18" height="12" rx="1" fill="#139A78" fillOpacity="0.22" />
      <circle cx="665" cy="238" r="6.5" fill="#FFFFFF" />
      <circle cx="700" cy="238" r="6.5" fill="#FFFFFF" />
    </g>

    {/* Right Cluster: Temple Courtyard, Community Home & Lalbagh Glass House */}
    <g stroke="#1A2B26" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="M775 245 L775 204" strokeWidth="1.5" />
      <circle cx="775" cy="188" r="19" fill="#139A78" fillOpacity="0.8" />
      <path d="M812 245 L812 214" strokeWidth="1.5" />
      <circle cx="812" cy="200" r="14" fill="#1BBF96" fillOpacity="0.7" />

      <rect x="848" y="176" width="84" height="69" fill="#FFFDF9" />
      <path d="M862 176 L872 138 L908 138 L918 176 Z" fill="#FCF2EC" />
      <path d="M872 138 L879 114 L901 114 L908 138 Z" fill="#FFFFFF" />
      <line x1="890" y1="104" x2="890" y2="114" />
      <circle cx="890" cy="102" r="3" fill="#FBBF24" />
      <line x1="864" y1="196" x2="864" y2="245" />
      <line x1="882" y1="196" x2="882" y2="245" />
      <line x1="900" y1="196" x2="900" y2="245" />
      <line x1="918" y1="196" x2="918" y2="245" />
      <rect x="854" y="186" width="72" height="10" fill="#F7E4DA" />

      <rect x="942" y="138" width="94" height="107" fill="#FFFFFF" />
      <path d="M936 138 L989 102 L1042 138 Z" fill="#F5F1E9" />
      <rect x="956" y="156" width="18" height="22" fill="#EFF7F4" />
      <rect x="980" y="156" width="18" height="22" fill="#EFF7F4" />
      <rect x="1004" y="156" width="18" height="22" fill="#EFF7F4" />
      <rect x="976" y="204" width="26" height="41" fill="#FCF2EC" />

      <path
        d="M1046 245 L1046 184 Q1086 144 1126 184 L1126 245 Z"
        fill="#EFF7F4"
      />
      <path d="M1066 245 L1066 172" strokeOpacity="0.4" />
      <path d="M1086 245 L1086 164" strokeOpacity="0.4" />
      <path d="M1106 245 L1106 172" strokeOpacity="0.4" />
      <line x1="1046" y1="205" x2="1126" y2="205" strokeOpacity="0.4" />

      {/* Far-right park trees & garden wall anchored to x=1200 */}
      <rect x="1136" y="196" width="64" height="49" fill="#FFFDF9" />
      <path d="M1132 196 L1200 196 L1200 184 L1138 184 Z" fill="#F5F1E9" />
      <rect x="1152" y="210" width="22" height="22" fill="#EFF7F4" />
      <path d="M1168 245 L1168 206" strokeWidth="1.5" />
      <circle cx="1168" cy="186" r="22" fill="#139A78" fillOpacity="0.82" />
    </g>
  </svg>
);

export const DriverBigTrucksIllustration: React.FC<{ className?: string }> = ({
  className = '',
}) => (
  <svg
    viewBox="0 16 1200 296"
    preserveAspectRatio="xMidYMax slice"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`w-full h-auto select-none ${className}`}
    role="img"
    aria-label="Big Annapurna food rescue cargo trucks on Bengaluru avenue"
  >
    {/* Distant soft Bengaluru skyline & trees spanning edge-to-edge */}
    <path
      d="M0 274 L0 190 L70 190 L70 152 L118 152 L118 198 L175 198 L175 135 L210 118 L245 135 L245 198 L330 198 L330 274 Z"
      fill="#EFECE4"
    />
    <path
      d="M840 274 L840 185 L892 185 L892 140 L945 140 L945 170 L1005 170 L1005 125 L1052 125 L1052 178 L1120 178 L1120 190 L1200 190 L1200 274 Z"
      fill="#EAF3EE"
    />

    {/* Sun & soft clouds */}
    <circle cx="150" cy="52" r="22" fill="#FBBF24" />
    <path
      d="M126 66 C126 55 136 47 148 49 C153 40 167 38 176 46 C185 46 192 54 192 64 L202 64 L116 64 Z"
      fill="#FFFFFF"
      stroke="#1A2B26"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M995 56 C995 46 1004 39 1014 41 C1020 30 1037 28 1046 38 C1054 37 1061 44 1061 54 L1073 54 L983 54 Z"
      fill="#FFFFFF"
      stroke="#1A2B26"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />

    {/* Background avenue trees */}
    <g stroke="#1A2B26" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
      <line x1="68" y1="274" x2="68" y2="220" />
      <circle cx="68" cy="202" r="24" fill="#139A78" fillOpacity="0.28" />
      <line x1="690" y1="274" x2="690" y2="222" />
      <circle cx="690" cy="206" r="22" fill="#139A78" fillOpacity="0.24" />
      <line x1="1152" y1="274" x2="1152" y2="224" />
      <circle cx="1152" cy="208" r="20" fill="#1BBF96" fillOpacity="0.28" />
    </g>

    {/* Avenue road & dashed lane markings edge-to-edge */}
    <rect x="0" y="274" width="1200" height="46" fill="#EFEAE0" />
    <line x1="0" y1="274" x2="1200" y2="274" stroke="#1A2B26" strokeWidth="1.8" strokeLinecap="round" />
    <line
      x1="0"
      y1="296"
      x2="1200"
      y2="296"
      stroke="#B8B0A0"
      strokeWidth="2.5"
      strokeDasharray="24 18"
      strokeLinecap="round"
    />

    {/* BIG TRUCK 1: Heavy 10-Wheeler Refrigerated Food-Rescue Truck (Center-Left Hero) */}
    <g stroke="#1A2B26" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      {/* Ground shadow */}
      <ellipse cx="385" cy="275" rx="285" ry="7" fill="#17231D" fillOpacity="0.14" stroke="none" />

      {/* Speed wind lines */}
      <line x1="42" y1="116" x2="86" y2="116" stroke="#139A78" strokeWidth="2" />
      <line x1="28" y1="142" x2="82" y2="142" stroke="#EA6C53" strokeWidth="2" />
      <line x1="54" y1="168" x2="88" y2="168" stroke="#139A78" strokeWidth="1.6" />

      {/* Heavy Cargo Box */}
      <rect x="102" y="54" width="398" height="178" rx="10" fill="#FFFFFF" />
      {/* Roof cooling unit overhang */}
      <path d="M460 54 L526 54 Q538 54 538 66 L538 96 L460 96 Z" fill="#EFF7F4" />
      <line x1="474" y1="68" x2="522" y2="68" strokeWidth="1.6" />
      <line x1="474" y1="78" x2="522" y2="78" strokeWidth="1.6" />
      <circle cx="516" cy="64" r="3" fill="#139A78" stroke="none" />

      {/* Cargo livery stripe */}
      <path d="M102 174 L500 174 L500 202 L102 202 Z" fill="#139A78" />
      <path d="M102 202 L500 202 L500 214 L102 214 Z" fill="#EA6C53" />

      {/* Panel ribs */}
      <line x1="196" y1="64" x2="196" y2="166" stroke="#DCECE5" strokeWidth="1.6" />
      <line x1="296" y1="64" x2="296" y2="166" stroke="#DCECE5" strokeWidth="1.6" />
      <line x1="396" y1="64" x2="396" y2="166" stroke="#DCECE5" strokeWidth="1.6" />

      {/* Bold Truck Branding */}
      <text
        x="284"
        y="114"
        textAnchor="middle"
        fill="#154334"
        stroke="none"
        fontFamily="Bricolage Grotesque, Plus Jakarta Sans, sans-serif"
        fontWeight="700"
        fontSize="30"
        letterSpacing="1.5"
      >
        ANNAPURNA
      </text>
      <text
        x="284"
        y="142"
        textAnchor="middle"
        fill="#4C5D54"
        stroke="none"
        fontFamily="JetBrains Mono, monospace"
        fontWeight="600"
        fontSize="14"
        letterSpacing="2"
      >
        COLD-CHAIN RESCUE FLEET
      </text>

      {/* Cab-over-engine heavy truck cab */}
      <path
        d="M500 96 L596 96 Q622 96 632 126 L644 176 L644 232 L500 232 Z"
        fill="#EA6C53"
      />
      {/* Cab windshield */}
      <path
        d="M538 110 L590 110 Q608 110 616 134 L622 158 L538 158 Z"
        fill="#EFF7F4"
      />
      {/* Driver silhouette inside cab */}
      <circle cx="572" cy="133" r="9" fill="#154334" stroke="none" />
      <path d="M558 158 C558 145 586 145 586 158 Z" fill="#154334" stroke="none" />
      {/* Side mirror & door handle */}
      <rect x="520" y="118" width="10" height="24" rx="2" fill="#FFFFFF" />
      <line x1="538" y1="168" x2="538" y2="224" strokeWidth="1.5" />
      <line x1="550" y1="176" x2="564" y2="176" strokeWidth="2.2" />
      {/* Front grille & headlights */}
      <rect x="616" y="176" width="22" height="28" rx="3" fill="#FFFDF9" />
      <line x1="620" y1="184" x2="634" y2="184" strokeWidth="1.5" />
      <line x1="620" y1="192" x2="634" y2="192" strokeWidth="1.5" />
      <rect x="634" y="208" width="12" height="11" rx="2" fill="#FBBF24" />
      {/* Headlight beam */}
      <path d="M648 210 L692 200 L692 226 L648 218 Z" fill="#FBBF24" fillOpacity="0.28" stroke="none" />

      {/* Heavy Chassis Rail & Bumper */}
      <rect x="96" y="232" width="554" height="14" rx="3" fill="#154334" />
      <rect x="112" y="220" width="28" height="14" rx="2" fill="#FBBF24" />

      {/* 4 Big Heavy Wheels (Tandem Rear + Mid + Front Steer) */}
      {[168, 232, 396, 586].map((cx) => (
        <g key={`t1-w-${cx}`}>
          <circle cx={cx} cy="252" r="24" fill="#17231D" />
          <circle cx={cx} cy="252" r="13" fill="#EFEAE0" />
          <circle cx={cx} cy="252" r="5" fill="#154334" />
        </g>
      ))}
    </g>

    {/* BIG TRUCK 2: Heavy 6-Wheeler Insulated Hot-Box Truck (Right) */}
    <g stroke="#1A2B26" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      {/* Ground shadow */}
      <ellipse cx="924" cy="275" rx="212" ry="6.5" fill="#17231D" fillOpacity="0.14" stroke="none" />

      {/* Cargo Box */}
      <rect x="722" y="84" width="286" height="148" rx="9" fill="#154334" />
      {/* Aerodynamic roof fairing */}
      <path d="M1008 88 Q1046 92 1068 122 L1008 122 Z" fill="#139A78" />
      {/* Coral rescue stripe */}
      <rect x="722" y="182" width="286" height="22" fill="#EA6C53" />
      <rect x="722" y="204" width="286" height="10" fill="#EFF7F4" />

      {/* Cargo Branding */}
      <text
        x="865"
        y="134"
        textAnchor="middle"
        fill="#FFFFFF"
        stroke="none"
        fontFamily="Bricolage Grotesque, Plus Jakarta Sans, sans-serif"
        fontWeight="700"
        fontSize="24"
        letterSpacing="1"
      >
        HOT-BOX CARGO
      </text>
      <text
        x="865"
        y="158"
        textAnchor="middle"
        fill="#9FE7D2"
        stroke="none"
        fontFamily="JetBrains Mono, monospace"
        fontWeight="600"
        fontSize="12"
        letterSpacing="1.6"
      >
        60°C+ THERMAL EXPRESS
      </text>

      {/* Cab */}
      <path
        d="M1008 122 L1082 122 Q1106 122 1116 150 L1126 184 L1126 232 L1008 232 Z"
        fill="#FFFFFF"
      />
      {/* Cab Windshield */}
      <path
        d="M1038 134 L1078 134 Q1094 134 1102 154 L1106 172 L1038 172 Z"
        fill="#EFF7F4"
      />
      {/* Driver silhouette */}
      <circle cx="1068" cy="152" r="7.5" fill="#154334" stroke="none" />
      <path d="M1056 172 C1056 161 1080 161 1080 172 Z" fill="#154334" stroke="none" />
      {/* Coral cab accent + headlight */}
      <rect x="1008" y="182" width="118" height="22" fill="#EA6C53" />
      <rect x="1116" y="208" width="11" height="10" rx="2" fill="#FBBF24" />
      <path d="M1129 210 L1164 202 L1164 224 L1129 217 Z" fill="#FBBF24" fillOpacity="0.28" stroke="none" />

      {/* Chassis Rail */}
      <rect x="716" y="232" width="414" height="13" rx="3" fill="#2A2F38" />

      {/* 3 Big Heavy Wheels */}
      {[782, 844, 1074].map((cx) => (
        <g key={`t2-w-${cx}`}>
          <circle cx={cx} cy="253" r="22" fill="#17231D" />
          <circle cx={cx} cy="253" r="11.5" fill="#EFEAE0" />
          <circle cx={cx} cy="253" r="4.5" fill="#EA6C53" />
        </g>
      ))}
    </g>
  </svg>
);

export const CentreCommunityIllustration: React.FC<{ className?: string }> = ({
  className = '',
}) => (
  <svg
    viewBox="0 16 1200 296"
    preserveAspectRatio="xMidYMax slice"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`w-full h-auto select-none ${className}`}
    role="img"
    aria-label="Anathashram, Vriddhashram, and Temple Annadana community centres in Bengaluru"
  >
    {/* Distant soft Bengaluru skyline silhouettes edge-to-edge */}
    <path
      d="M0 274 L0 198 L65 198 L65 168 L112 168 L112 210 L180 210 L180 274 Z"
      fill="#EFECE4"
    />
    <path
      d="M1040 274 L1040 198 L1090 198 L1090 156 L1142 156 L1142 192 L1200 192 L1200 274 Z"
      fill="#EAF3EE"
    />

    {/* Sun & soft clouds */}
    <circle cx="145" cy="52" r="21" fill="#FBBF24" />
    <path
      d="M122 65 C122 54 132 47 144 49 C149 40 163 38 172 46 C181 46 188 54 188 64 L198 64 L112 64 Z"
      fill="#FFFFFF"
      stroke="#1A2B26"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M645 48 C645 38 654 31 664 33 C670 22 687 20 696 30 C704 29 711 36 711 46 L723 46 L633 46 Z"
      fill="#FFFFFF"
      stroke="#1A2B26"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />

    {/* Soft pastel aura behind buildings */}
    <circle cx="230" cy="182" r="72" fill="#FCF2EC" fillOpacity="0.85" />
    <circle cx="600" cy="176" r="78" fill="#EFF7F4" fillOpacity="0.9" />
    <circle cx="965" cy="172" r="74" fill="#FEF9EC" fillOpacity="0.85" />

    {/* Courtyard ground & pathway edge-to-edge */}
    <rect x="0" y="274" width="1200" height="46" fill="#EFEAE0" />
    <line x1="0" y1="274" x2="1200" y2="274" stroke="#1A2B26" strokeWidth="1.8" strokeLinecap="round" />
    <line
      x1="0"
      y1="296"
      x2="1200"
      y2="296"
      stroke="#C9C0AF"
      strokeWidth="2"
      strokeDasharray="16 14"
      strokeLinecap="round"
    />

    {/* 1. ANATHASHRAM (Left — Children's Home & Dining Courtyard) */}
    <g stroke="#1A2B26" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      {/* Main Home Body */}
      <rect x="86" y="138" width="248" height="136" rx="4" fill="#FFFFFF" />
      {/* Terracotta Pitched Roof */}
      <path d="M72 140 L210 74 L348 140 Z" fill="#EA6C53" />
      <path d="M98 140 L210 88 L322 140 Z" fill="#FCF2EC" />
      {/* Signboard */}
      <rect x="132" y="122" width="156" height="24" rx="4" fill="#154334" />
      <text
        x="210"
        y="138"
        textAnchor="middle"
        fill="#FFFFFF"
        stroke="none"
        fontFamily="Bricolage Grotesque, Plus Jakarta Sans, sans-serif"
        fontWeight="700"
        fontSize="12.5"
        letterSpacing="1.2"
      >
        ANATHASHRAM
      </text>

      {/* Warm arched entrance & windows */}
      <path d="M188 274 L188 216 Q210 194 232 216 L232 274 Z" fill="#EFF7F4" />
      <line x1="210" y1="205" x2="210" y2="274" strokeWidth="1.3" />
      <rect x="108" y="166" width="32" height="36" rx="3" fill="#FEF9EC" />
      <line x1="124" y1="166" x2="124" y2="202" strokeWidth="1.2" />
      <line x1="108" y1="184" x2="140" y2="184" strokeWidth="1.2" />
      <rect x="280" y="166" width="32" height="36" rx="3" fill="#FEF9EC" />
      <line x1="296" y1="166" x2="296" y2="202" strokeWidth="1.2" />
      <line x1="280" y1="184" x2="312" y2="184" strokeWidth="1.2" />
      <rect x="108" y="218" width="52" height="30" rx="2" fill="#EFF7F4" />
      <rect x="260" y="218" width="52" height="30" rx="2" fill="#EFF7F4" />

      {/* Courtyard Neem Tree & Kids Swing */}
      <line x1="56" y1="274" x2="56" y2="196" strokeWidth="2" />
      <circle cx="56" cy="176" r="28" fill="#139A78" fillOpacity="0.82" />
      <circle cx="38" cy="186" r="18" fill="#1BBF96" fillOpacity="0.72" />
      {/* Children's dining bench outside */}
      <rect x="344" y="246" width="44" height="7" rx="2" fill="#F7E4DA" />
      <line x1="352" y1="253" x2="352" y2="274" />
      <line x1="380" y1="253" x2="380" y2="274" />
      <ellipse cx="366" cy="242" rx="10" ry="4" fill="#FFFFFF" />
    </g>

    {/* 2. VRIDDHASHRAM (Center — Senior Residence with Shaded Verandah) */}
    <g stroke="#1A2B26" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      {/* Ground floor residence */}
      <rect x="444" y="136" width="304" height="138" rx="4" fill="#FFFDF9" />
      {/* Upper quiet dormer */}
      <rect x="536" y="88" width="120" height="48" fill="#FFFFFF" />
      <path d="M524 88 L596 52 L668 88 Z" fill="#139A78" />
      <rect x="562" y="100" width="24" height="22" rx="2" fill="#EFF7F4" />
      <rect x="606" y="100" width="24" height="22" rx="2" fill="#EFF7F4" />

      {/* Sloping Verandah Canopy */}
      <path d="M428 158 L444 134 L748 134 L764 158 Z" fill="#154334" />
      {/* Signboard */}
      <rect x="514" y="122" width="164" height="24" rx="4" fill="#FFFFFF" />
      <text
        x="596"
        y="138"
        textAnchor="middle"
        fill="#154334"
        stroke="none"
        fontFamily="Bricolage Grotesque, Plus Jakarta Sans, sans-serif"
        fontWeight="700"
        fontSize="12.5"
        letterSpacing="1.2"
      >
        VRIDDHASHRAM
      </text>

      {/* Verandah Pillars */}
      <line x1="462" y1="158" x2="462" y2="274" strokeWidth="2.4" />
      <line x1="538" y1="158" x2="538" y2="274" strokeWidth="2.4" />
      <line x1="654" y1="158" x2="654" y2="274" strokeWidth="2.4" />
      <line x1="730" y1="158" x2="730" y2="274" strokeWidth="2.4" />

      {/* Warm Porch Lanterns */}
      <circle cx="500" cy="172" r="5" fill="#FBBF24" />
      <line x1="500" y1="158" x2="500" y2="167" strokeWidth="1.2" />
      <circle cx="692" cy="172" r="5" fill="#FBBF24" />
      <line x1="692" y1="158" x2="692" y2="167" strokeWidth="1.2" />

      {/* Double Wooden Door & Windows */}
      <rect x="572" y="204" width="48" height="70" rx="2" fill="#FCF2EC" />
      <line x1="596" y1="204" x2="596" y2="274" strokeWidth="1.3" />
      <rect x="478" y="192" width="42" height="40" rx="3" fill="#EFF7F4" />
      <rect x="672" y="192" width="42" height="40" rx="3" fill="#EFF7F4" />

      {/* Shaded Garden Bench with Senior Residents */}
      <rect x="476" y="252" width="60" height="8" rx="2" fill="#EA6C53" />
      <line x1="484" y1="260" x2="484" y2="274" />
      <line x1="528" y1="260" x2="528" y2="274" />
      <circle cx="496" cy="236" r="6" fill="#FFFFFF" />
      <path d="M487 252 C487 242 505 242 505 252 Z" fill="#139A78" />
      <circle cx="516" cy="237" r="6" fill="#FFFFFF" />
      <path d="M507 252 C507 243 525 243 525 252 Z" fill="#EA6C53" />

      {/* Tree between Vriddhashram and Temple */}
      <line x1="786" y1="274" x2="786" y2="200" strokeWidth="2" />
      <circle cx="786" cy="180" r="25" fill="#139A78" fillOpacity="0.82" />
    </g>

    {/* 3. TEMPLE & ANNADANA POINT (Right — Gopuram Spire & Serving Mandapam) */}
    <g stroke="#1A2B26" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      {/* Temple Mandapam Base */}
      <rect x="840" y="164" width="238" height="110" rx="3" fill="#FFFDF9" />
      {/* Stepped South Indian Gopuram Spire */}
      <path d="M886 164 L902 122 L1016 122 L1032 164 Z" fill="#FCF2EC" />
      <path d="M904 122 L918 86 L1000 86 L1014 122 Z" fill="#FFFFFF" />
      <path d="M922 86 L934 56 L984 56 L996 86 Z" fill="#F7E4DA" />
      {/* Barrel-vaulted Shikhara top & Kalashas */}
      <path d="M930 56 Q959 34 988 56 Z" fill="#EA6C53" />
      <line x1="943" y1="32" x2="943" y2="44" />
      <circle cx="943" cy="30" r="3.5" fill="#FBBF24" />
      <line x1="959" y1="28" x2="959" y2="42" />
      <circle cx="959" cy="26" r="4" fill="#FBBF24" />
      <line x1="975" y1="32" x2="975" y2="44" />
      <circle cx="975" cy="30" r="3.5" fill="#FBBF24" />

      {/* Decorative Gopuram Pillars/Windows */}
      <rect x="946" y="132" width="26" height="24" rx="2" fill="#FEF9EC" />
      <rect x="949" y="96" width="20" height="18" rx="2" fill="#EFF7F4" />

      {/* Temple Signboard */}
      <rect x="876" y="156" width="166" height="24" rx="4" fill="#154334" />
      <text
        x="959"
        y="172"
        textAnchor="middle"
        fill="#FFFFFF"
        stroke="none"
        fontFamily="Bricolage Grotesque, Plus Jakarta Sans, sans-serif"
        fontWeight="700"
        fontSize="12"
        letterSpacing="1"
      >
        TEMPLE ANNADANA
      </text>

      {/* Mandapam Columns & Sanctum Arch */}
      <line x1="860" y1="180" x2="860" y2="274" strokeWidth="2.4" />
      <line x1="900" y1="180" x2="900" y2="274" strokeWidth="2.4" />
      <line x1="1018" y1="180" x2="1018" y2="274" strokeWidth="2.4" />
      <line x1="1058" y1="180" x2="1058" y2="274" strokeWidth="2.4" />

      <path d="M926 274 L926 218 Q959 194 992 218 L992 274 Z" fill="#FEF9EC" />
      {/* Hanging Temple Brass Lamp */}
      <line x1="959" y1="204" x2="959" y2="220" strokeWidth="1.3" />
      <circle cx="959" cy="224" r="5" fill="#FBBF24" />

      {/* Annadana Food Serving Counter Outside Temple */}
      <rect x="1086" y="232" width="70" height="42" rx="3" fill="#FFFFFF" />
      <rect x="1082" y="226" width="78" height="8" rx="2" fill="#139A78" />
      {/* Steel Food Vessels on Counter */}
      <rect x="1096" y="212" width="22" height="14" rx="3" fill="#EFF7F4" />
      <path d="M1094 212 L1120 212" strokeWidth="2" />
      <rect x="1126" y="214" width="20" height="12" rx="3" fill="#FCF2EC" />
      <path d="M1124 214 L1148 214" strokeWidth="2" />
      {/* Warm Steam */}
      <path d="M1105 206 Q1102 198 1108 192" stroke="#EA6C53" strokeWidth="1.4" />
      <path d="M1136 208 Q1139 200 1134 194" stroke="#EA6C53" strokeWidth="1.4" />
    </g>
  </svg>
);

export const HubWarehouseIllustration: React.FC<{ className?: string }> = ({
  className = '',
}) => (
  <svg
    viewBox="0 16 1200 296"
    preserveAspectRatio="xMidYMax slice"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`w-full h-auto select-none ${className}`}
    role="img"
    aria-label="Annapurna Cold-Chain Sort Hub warehouse, loading bays, and neighbourhood temple in Bengaluru"
  >
    {/* Distant soft Bengaluru skyline edge-to-edge */}
    <path
      d="M0 274 L0 200 L72 200 L72 172 L120 172 L120 212 L185 212 L185 274 Z"
      fill="#EFECE4"
    />
    <path
      d="M1015 274 L1015 196 L1068 196 L1068 158 L1120 158 L1120 194 L1200 194 L1200 274 Z"
      fill="#EAF3EE"
    />

    {/* Sun & soft clouds */}
    <circle cx="155" cy="52" r="20" fill="#FBBF24" />
    <path
      d="M132 65 C132 54 142 47 154 49 C159 40 173 38 182 46 C191 46 198 54 198 64 L208 64 L122 64 Z"
      fill="#FFFFFF"
      stroke="#1A2B26"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M955 54 C955 44 964 37 974 39 C980 28 997 26 1006 36 C1014 35 1021 42 1021 52 L1033 52 L943 52 Z"
      fill="#FFFFFF"
      stroke="#1A2B26"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />

    {/* Soft pastel aura behind structures */}
    <circle cx="170" cy="196" r="56" fill="#FEF9EC" fillOpacity="0.9" />
    <circle cx="600" cy="168" r="95" fill="#EFF7F4" fillOpacity="0.85" />
    <circle cx="1010" cy="192" r="62" fill="#FCF2EC" fillOpacity="0.8" />

    {/* Ground & loading apron edge-to-edge */}
    <rect x="0" y="274" width="1200" height="46" fill="#EFEAE0" />
    <line x1="0" y1="274" x2="1200" y2="274" stroke="#1A2B26" strokeWidth="1.8" strokeLinecap="round" />
    <line
      x1="0"
      y1="296"
      x2="1200"
      y2="296"
      stroke="#C9C0AF"
      strokeWidth="2"
      strokeDasharray="18 14"
      strokeLinecap="round"
    />

    {/* LEFT: Small Neighbourhood Corner Temple */}
    <g stroke="#1A2B26" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <rect x="92" y="194" width="126" height="80" rx="3" fill="#FFFDF9" />
      {/* Petite stepped gopuram */}
      <path d="M114 194 L126 164 L184 164 L196 194 Z" fill="#FCF2EC" />
      <path d="M128 164 L138 140 L172 140 L182 164 Z" fill="#FFFFFF" />
      <path d="M136 140 Q155 122 174 140 Z" fill="#EA6C53" />
      <line x1="155" y1="116" x2="155" y2="128" />
      <circle cx="155" cy="114" r="3.5" fill="#FBBF24" />
      {/* Pillars & Sanctum */}
      <line x1="108" y1="194" x2="108" y2="274" strokeWidth="2" />
      <line x1="202" y1="194" x2="202" y2="274" strokeWidth="2" />
      <path d="M136 274 L136 230 Q155 212 174 230 L174 274 Z" fill="#FEF9EC" />
      <circle cx="155" cy="236" r="4" fill="#FBBF24" />
      {/* Sacred Neem Tree */}
      <line x1="56" y1="274" x2="56" y2="204" strokeWidth="2" />
      <circle cx="56" cy="186" r="24" fill="#139A78" fillOpacity="0.82" />
    </g>

    {/* CENTER: COLD-CHAIN SORT HUB & WAREHOUSE */}
    <g stroke="#1A2B26" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      {/* Main Warehouse Body */}
      <rect x="284" y="106" width="584" height="168" rx="6" fill="#FFFFFF" />

      {/* Arched / Insulated Steel Warehouse Roof */}
      <path d="M272 106 L318 68 L834 68 L880 106 Z" fill="#154334" />
      <rect x="348" y="54" width="64" height="14" rx="2" fill="#EFF7F4" />
      <rect x="740" y="54" width="64" height="14" rx="2" fill="#EFF7F4" />
      {/* Solar / skylight panels on roof */}
      <rect x="444" y="76" width="76" height="18" rx="2" fill="#139A78" />
      <rect x="632" y="76" width="76" height="18" rx="2" fill="#139A78" />

      {/* Bold Warehouse Signboard */}
      <rect x="410" y="96" width="332" height="34" rx="5" fill="#FFFFFF" />
      <text
        x="576"
        y="118"
        textAnchor="middle"
        fill="#154334"
        stroke="none"
        fontFamily="Bricolage Grotesque, Plus Jakarta Sans, sans-serif"
        fontWeight="700"
        fontSize="16"
        letterSpacing="1.4"
      >
        COLD-CHAIN SORT HUB
      </text>

      {/* Rescue Green & Coral Wall Band */}
      <rect x="284" y="142" width="584" height="10" fill="#139A78" />
      <rect x="284" y="152" width="584" height="6" fill="#EA6C53" />

      {/* Loading Bay 01 (Left Bay with stacked thermal crates) */}
      <rect x="314" y="176" width="174" height="98" rx="3" fill="#FAF8F3" />
      <rect x="314" y="176" width="174" height="22" fill="#EFF7F4" />
      <line x1="314" y1="187" x2="488" y2="187" strokeWidth="1.2" />
      <text
        x="401"
        y="171"
        textAnchor="middle"
        fill="#4C5D54"
        stroke="none"
        fontFamily="JetBrains Mono, monospace"
        fontWeight="700"
        fontSize="10"
      >
        BAY 01 · INBOUND QC
      </text>
      {/* Stacked Thermal Food Crates inside Bay 01 */}
      <rect x="330" y="238" width="44" height="36" rx="2" fill="#139A78" />
      <rect x="330" y="204" width="44" height="34" rx="2" fill="#EFF7F4" />
      <rect x="382" y="242" width="42" height="32" rx="2" fill="#EA6C53" />
      <rect x="382" y="212" width="42" height="30" rx="2" fill="#FCF2EC" />
      {/* QC Thermometer Desk */}
      <rect x="434" y="236" width="42" height="38" rx="2" fill="#FFFFFF" />
      <rect x="444" y="218" width="22" height="18" rx="2" fill="#154334" />
      <circle cx="455" cy="227" r="3" fill="#139A78" stroke="none" />

      {/* Center Safety Inspection Glass Office */}
      <rect x="514" y="176" width="124" height="98" rx="3" fill="#EFF7F4" />
      <line x1="576" y1="176" x2="576" y2="274" strokeWidth="1.4" />
      <rect x="528" y="192" width="34" height="38" rx="2" fill="#FFFFFF" />
      <rect x="590" y="192" width="34" height="38" rx="2" fill="#FFFFFF" />
      {/* Safety Cross Shield Emblem */}
      <circle cx="576" cy="248" r="11" fill="#139A78" />
      <line x1="576" y1="243" x2="576" y2="253" stroke="#FFFFFF" strokeWidth="2.2" />
      <line x1="571" y1="248" x2="581" y2="248" stroke="#FFFFFF" strokeWidth="2.2" />

      {/* Loading Bay 02 (Right Bay with Insulated Dispatch Van) */}
      <rect x="664" y="176" width="174" height="98" rx="3" fill="#FAF8F3" />
      <rect x="664" y="176" width="174" height="22" fill="#EFF7F4" />
      <line x1="664" y1="187" x2="838" y2="187" strokeWidth="1.2" />
      <text
        x="751"
        y="171"
        textAnchor="middle"
        fill="#4C5D54"
        stroke="none"
        fontFamily="JetBrains Mono, monospace"
        fontWeight="700"
        fontSize="10"
      >
        BAY 02 · VERIFIED STOCK
      </text>
      {/* Parked Insulated Hub Van */}
      <rect x="684" y="216" width="84" height="44" rx="4" fill="#FFFFFF" />
      <path d="M768 224 L794 224 L806 240 L806 260 L768 260 Z" fill="#EA6C53" />
      <rect x="774" y="229" width="18" height="12" rx="1" fill="#EFF7F4" />
      <rect x="694" y="232" width="60" height="12" rx="2" fill="#139A78" />
      <circle cx="708" cy="264" r="10" fill="#17231D" />
      <circle cx="708" cy="264" r="4.5" fill="#EFEAE0" />
      <circle cx="786" cy="264" r="10" fill="#17231D" />
      <circle cx="786" cy="264" r="4.5" fill="#EFEAE0" />
    </g>

    {/* RIGHT: Chiller Cold-Room Annex & Hot-Box Pallets */}
    <g stroke="#1A2B26" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <rect x="896" y="162" width="152" height="112" rx="4" fill="#EFF7F4" />
      <rect x="890" y="152" width="164" height="12" rx="2" fill="#154334" />
      {/* Cold room doors */}
      <rect x="914" y="188" width="54" height="86" rx="2" fill="#FFFFFF" />
      <rect x="976" y="188" width="54" height="86" rx="2" fill="#FFFFFF" />
      {/* Temperature gauge */}
      <circle cx="941" cy="212" r="9" fill="#EFF7F4" />
      <circle cx="1003" cy="212" r="9" fill="#FCF2EC" />
      <text
        x="972"
        y="179"
        textAnchor="middle"
        fill="#154334"
        stroke="none"
        fontFamily="JetBrains Mono, monospace"
        fontWeight="700"
        fontSize="10"
      >
        CHILLER &amp; HOT HOLD
      </text>

      {/* Stacked Pallets Outside */}
      <rect x="1066" y="244" width="44" height="24" rx="2" fill="#EA6C53" />
      <rect x="1066" y="220" width="44" height="24" rx="2" fill="#FFFFFF" />
      <rect x="1062" y="268" width="52" height="6" rx="1" fill="#154334" />

      {/* Right Avenue Tree */}
      <line x1="1142" y1="274" x2="1142" y2="206" strokeWidth="2" />
      <circle cx="1142" cy="188" r="24" fill="#139A78" fillOpacity="0.82" />
    </g>
  </svg>
);

export const ThaliTwinVignette: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 240 135"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`w-full h-auto select-none ${className}`}
    aria-hidden="true"
  >
    <ellipse cx="105" cy="96" rx="76" ry="20" fill="#FFFFFF" stroke="#1A2B26" strokeWidth="1.4" />
    <ellipse cx="105" cy="94" rx="64" ry="14" fill="#EFF7F4" stroke="#1A2B26" strokeWidth="1.1" />
    <path d="M62 94 Q80 68 100 94 Z" fill="#FFFFFF" stroke="#1A2B26" strokeWidth="1.3" />
    <ellipse cx="116" cy="86" rx="14" ry="7" fill="#FBBF24" fillOpacity="0.55" stroke="#1A2B26" strokeWidth="1.3" />
    <ellipse cx="144" cy="92" rx="13" ry="6.5" fill="#139A78" fillOpacity="0.35" stroke="#1A2B26" strokeWidth="1.3" />
    <path d="M78 62 Q73 50 80 40" stroke="#EA6C53" strokeWidth="1.3" strokeLinecap="round" />
    <path d="M116 70 Q122 58 115 48" stroke="#EA6C53" strokeWidth="1.3" strokeLinecap="round" />
    <rect x="184" y="66" width="32" height="44" rx="4" fill="#FFFFFF" stroke="#1A2B26" strokeWidth="1.4" />
    <rect x="190" y="74" width="20" height="14" rx="2" fill="#154334" />
    <circle cx="200" cy="99" r="3.5" fill="#139A78" />
    <line x1="20" y1="118" x2="224" y2="118" stroke="#1A2B26" strokeWidth="1.2" strokeLinecap="round" />
  </svg>
);

export const AreaPoolVignette: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 240 135"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`w-full h-auto select-none ${className}`}
    aria-hidden="true"
  >
    <rect x="26" y="42" width="44" height="76" fill="#FFFFFF" stroke="#1A2B26" strokeWidth="1.4" />
    <path d="M22 42 L48 24 L74 42 Z" fill="#FCF2EC" stroke="#1A2B26" strokeWidth="1.4" />
    <rect x="36" y="54" width="10" height="12" stroke="#1A2B26" strokeWidth="1.1" />
    <rect x="52" y="54" width="10" height="12" stroke="#1A2B26" strokeWidth="1.1" />
    <rect x="40" y="90" width="16" height="28" fill="#F7E4DA" stroke="#1A2B26" strokeWidth="1.2" />

    <path
      d="M72 72 C102 72, 108 86, 140 86"
      stroke="#139A78"
      strokeWidth="2"
      strokeDasharray="4 4"
      strokeLinecap="round"
    />
    <circle cx="106" cy="79" r="9" fill="#EFF7F4" stroke="#139A78" strokeWidth="1.3" />
    <text x="106" y="83" textAnchor="middle" fontSize="10" fontWeight="700" fill="#154334">
      +
    </text>

    <rect x="142" y="58" width="72" height="60" fill="#FFFFFF" stroke="#1A2B26" strokeWidth="1.4" />
    <path d="M154 58 L164 30 L192 30 L202 58 Z" fill="#EFF7F4" stroke="#1A2B26" strokeWidth="1.4" />
    <line x1="178" y1="20" x2="178" y2="30" stroke="#1A2B26" strokeWidth="1.4" />
    <circle cx="178" cy="18" r="3" fill="#FBBF24" />
    <line x1="158" y1="74" x2="158" y2="118" stroke="#1A2B26" strokeWidth="1.3" />
    <line x1="178" y1="74" x2="178" y2="118" stroke="#1A2B26" strokeWidth="1.3" />
    <line x1="198" y1="74" x2="198" y2="118" stroke="#1A2B26" strokeWidth="1.3" />
    <line x1="16" y1="118" x2="226" y2="118" stroke="#1A2B26" strokeWidth="1.2" strokeLinecap="round" />
  </svg>
);

export const MapScooterVignette: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 240 135"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`w-full h-auto select-none ${className}`}
    aria-hidden="true"
  >
    <path d="M24 114 Q86 92 128 106 T218 96" stroke="#139A78" strokeWidth="2" strokeDasharray="5 4" />
    <path
      d="M66 34 C54 34 45 43 45 55 C45 71 66 88 66 88 C66 88 87 71 87 55 C87 43 78 34 66 34 Z"
      fill="#FCF2EC"
      stroke="#1A2B26"
      strokeWidth="1.4"
    />
    <circle cx="66" cy="54" r="6" fill="#EA6C53" />
    <line x1="112" y1="118" x2="112" y2="86" stroke="#1A2B26" strokeWidth="1.4" />
    <circle cx="112" cy="72" r="15" fill="#139A78" fillOpacity="0.3" stroke="#1A2B26" strokeWidth="1.3" />
    <circle cx="156" cy="109" r="9" fill="#FFFFFF" stroke="#1A2B26" strokeWidth="1.4" />
    <circle cx="198" cy="109" r="9" fill="#FFFFFF" stroke="#1A2B26" strokeWidth="1.4" />
    <path
      d="M156 109 L168 88 L187 88 L196 109"
      fill="#EA6C53"
      stroke="#1A2B26"
      strokeWidth="1.4"
      strokeLinejoin="round"
    />
    <path d="M187 88 L183 72 L192 70" stroke="#1A2B26" strokeWidth="1.4" strokeLinecap="round" />
    <rect x="144" y="75" width="20" height="17" rx="2" fill="#F7E4DA" stroke="#1A2B26" strokeWidth="1.3" />
    <line x1="16" y1="118" x2="226" y2="118" stroke="#1A2B26" strokeWidth="1.2" strokeLinecap="round" />
  </svg>
);
