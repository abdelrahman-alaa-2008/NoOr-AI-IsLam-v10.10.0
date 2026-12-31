/* المصدر الوحيد للإذاعات لكل المنصات. عدّل هنا فقط.
   كل محطة: [الاسم، المعرّف، مصدر احتياطي اختياري]. لكل QRP_* خوادمها الخاصة في streams. */
window.NOOR_RADIOS = {
  "stations": [
    [
      "إذاعة القرآن الكريم من القاهرة",
      "QRP_CAIRO"
    ],
    [
      "إذاعة القرآن الكريم من السعودية",
      "QRP_SAUDI"
    ],
    [
      "إذاعة القرآن الكريم من المغرب",
      "sq:Radio-Quran-Morocco"
    ],
    [
      "إذاعة القرآن الكريم من قطر",
      "sq:Radio-Quran-Qatar"
    ],
    [
      "إذاعة القرآن الكريم من البحرين",
      "QRP_BAHRAIN",
      "sq:Radio-Quran-Bahrain"
    ],
    [
      "إذاعة القرآن الكريم من الأردن",
      "QRP_JORDAN",
      "sq:Radio-Quran-Jordan"
    ]
  ],
  /* قنوات MP3Quran (qurango.net): تلاوات مسجلة تُبث على مدار الساعة، وليست بثاً إذاعياً حياً */
  "reciters": [["الشيخ عبد الباسط عبد الصمد — مرتل", "abdulbasit_abdulsamad"], ["الشيخ عبد الباسط عبد الصمد — مجود", "abdulbasit_abdulsamad_mojawwad"], ["الشيخ محمد صديق المنشاوي — مرتل", "mohammed_siddiq_alminshawi"], ["الشيخ محمد صديق المنشاوي — مجود", "mohammed_siddiq_alminshawi_mojawwad"], ["الشيخ محمود خليل الحصري — مرتل", "mahmoud_khalil_alhussary"], ["الشيخ محمود خليل الحصري — مجود", "mahmoud_khalil_alhussary_mojawwad"], ["الشيخ مصطفى إسماعيل", "mustafa_ismail"]],
  "streams": {
    "cairo": [
      "https://stream.radiojar.com/8s5u5tpdtwzuv",
      "https://n12.radiojar.com/8s5u5tpdtwzuv",
      "https://n11.radiojar.com/8s5u5tpdtwzuv"
    ],
    "saudi": [
      "https://stream.radiojar.com/0tpy1h0kxtzuv",
      "https://n12.radiojar.com/0tpy1h0kxtzuv"
    ],
    "bahrain": [
      "https://5c7b683162943.streamlock.net/live/ngrp:radio-106-1_all/playlist.m3u8"
    ],
    "jordan": [
      "https://jrtv-live.ercdn.net/jrradio/quranradio.m3u8"
    ]
  }
};
