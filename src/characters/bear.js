// クマ：いちばん速いアタック。左足で打つ。頭が下になるまで倒れるローリング
(() => {
  'use strict';
  const { addCharacter } = Takraw;
  const { both } = Takraw; // characters/roster.js
  const { V } = Takraw; // core/math.js
  const { SPK } = Takraw; // motion/form-attack.js

  const DIVEC = [1, V(-0.46, -0.83, -0.31), V(-0.37, 0.5, -0.78)];

  addCharacter({
    id: 'man_bear',
    name: 'クマ',
    type: 'いちばん速いアタック',
    price: 1500,
    ab: [9, 7, 4, 3, 7],
    job: 'A',
    like: 'roll',
    foot: 'L',
    show: ['roll'],
    look: {
      mix: [0.9, -0.6, 0, 0.7, 0, 0],
      hair: 1,
      tone: [0.74, 0.6, 0.5],
      hairc: 0x6b3a22,
      fit: [0.03, 0.014, 0.016, 0.012],
      wrap: both('fa', -0.12, 0.93),
    },
    form: 'headdown',
    motion: {
      roll: {
        S: { ...SPK.roll, side: 0, leg: 0.3, twJ: -0.5, foot: [-0.04, 0.06] },
        C: DIVEC,
        // 踏み切りから一気に後ろへ倒れ、当たるときには頭が腰よりずっと下、背中が味方のほうを向く
        O: [
          [-0.2, V(-0.15, 0.98, -0.1), V(0.45, 0.1, 0.88)],
          [-0.09, V(-0.22, 0.93, -0.28), V(0.58, 0.3, 0.75)],
          [0, V(-0.25, 0.74, -0.62), V(0.62, 0.62, 0.48)],
          [0.12, V(-0.31, 0.52, -0.79), V(0.58, 0.77, 0.27)],
          [0.35, V(-0.52, -0.05, -0.85), V(0.3, 0.92, -0.24)],
          [0.59, V(-0.56, -0.5, -0.66), V(0, 0.79, -0.61)],
          [0.82, V(-0.51, -0.73, -0.46), V(-0.2, 0.61, -0.77)],
          DIVEC,
          [1.23, V(-0.48, -0.87, -0.1), V(-0.45, 0.35, -0.82)],
          [1.4, V(-0.52, -0.85, 0.02), V(-0.28, 0.18, -0.94)],
          [1.57, V(-0.54, -0.84, 0.02), V(0, 0, -1)],
        ],

        // 着地と起き上がりは基本のロールと同じ
        Z: {},
        free: true,

        // 逆の脚：踏み切りの前に高く振り上げ、当たるときはひざを曲げて横、着地へ向けてまた真上へ
        L: [
          [-0.26, [0, -0.6, -0.5]],
          [-0.18, [0.12, -0.5, 0.1]],
          [-0.09, [0.36, 0.1, 0.68]],
          [0, [0.24, 0.48, 0.6]],
          [0.12, [0.23, 0.53, 0.56]],
          [0.35, [0.38, 0.36, 0.64]],
          [0.59, [0.52, 0.08, 0.62]],
          [0.84, [0.52, -0.2, 0.46]],
          [1.06, [0.38, -0.24, 0.36]],
          [1.23, [0.32, -0.16, 0.38]],
          [1.4, [0.36, -0.06, 0.46]],
          [1.57, [0.46, 0.2, 0.5]],
          [1.74, [0.44, 0.46, 0.4]],
          [1.9, [0.32, 0.68, 0.16]],
          [2, [0.2, 0.79, 0.02]],
        ],

        // 蹴り脚：ひざをたたんで上げ、頭が下がる勢いで真上・ネット側へ伸ばす。打ったら体の下を通して床へ
        K: [
          [0, [-0.04, -0.84, 0.06]],
          [0.12, [-0.03, -0.6, 0.18]],
          [0.24, [-0.05, -0.34, 0.36]],
          [0.36, [-0.06, -0.06, 0.42]],
          [0.48, [-0.08, 0.22, 0.42]],
          [0.6, [-0.1, 0.52, 0.36]],
          [0.72, [-0.11, 0.77, 0.18]],
          [0.85, [-0.1, 0.86, -0.06]],
          [1, [-0.07, 0.8, -0.33]],
          [1.09, [-0.03, 0.7, -0.51]],
          [1.23, [0.04, 0.46, -0.7]],
          [1.4, [0.13, 0, -0.78]],
          [1.57, [0.24, -0.32, -0.56]],
          [1.74, [0.27, -0.44, -0.34]],
          [1.87, [0.28, -0.56, -0.22]],
          [2, [0.28, -0.79, -0.11]],
        ],

        // 蹴り足側の腕：真上へ上げて踏み切り、当たるときは横へまっすぐ、そのまま床へ
        B: [
          [-0.26, [0, -0.45, 0.15]],
          [-0.16, [-0.12, 0, 0.35]],
          [-0.09, [0.02, 0.42, 0.18]],
          [0, [0.18, 0.42, 0.28]],
          [0.12, [0.26, 0.35, 0.32]],
          [0.35, [0.1, 0.26, 0.3]],
          [0.59, [-0.28, 0.1, 0.16]],
          [0.84, [-0.46, 0.08, 0.1]],
          [1.06, [-0.52, 0, 0.02]],
          [1.23, [-0.45, -0.2, -0.1]],
          [1.4, [-0.2, -0.46, -0.14]],
          [1.57, [0, -0.52, -0.06]],
          [2, [-0.1, -0.5, 0.1]],
        ],

        // 逆の腕：逆の脚に沿わせて伸ばし、着地で床へ
        A: [
          [-0.26, [0.1, -0.4, 0.25]],
          [-0.17, [0.38, -0.18, 0.2]],
          [-0.09, [0.48, -0.06, 0.14]],
          [0, [0.45, -0.08, 0.26]],
          [0.12, [0.42, -0.04, 0.32]],
          [0.35, [0.41, 0.2, 0.28]],
          [0.59, [0.36, 0.38, 0.12]],
          [0.84, [0.22, 0.48, 0]],
          [1.06, [0.14, 0.52, -0.03]],
          [1.23, [0.2, 0.49, -0.04]],
          [1.4, [0.32, 0.4, -0.06]],
          [1.57, [0.44, 0.2, -0.08]],
          [1.74, [0.4, -0.16, -0.06]],
          [2, [0.1, -0.5, 0]],
        ],
      },
    },
    face: 'data:image/webp;base64,UklGRjoJAABXRUJQVlA4WAoAAAAgAAAAjwAAjwAASUNDUMgBAAAAAAHIAAAAAAQwAABtbnRyUkdCIFhZWiAH4AABAAEAAAAAAABhY3NwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQAA9tYAAQAAAADTLQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAlkZXNjAAAA8AAAACRyWFlaAAABFAAAABRnWFlaAAABKAAAABRiWFlaAAABPAAAABR3dHB0AAABUAAAABRyVFJDAAABZAAAAChnVFJDAAABZAAAAChiVFJDAAABZAAAAChjcHJ0AAABjAAAADxtbHVjAAAAAAAAAAEAAAAMZW5VUwAAAAgAAAAcAHMAUgBHAEJYWVogAAAAAAAAb6IAADj1AAADkFhZWiAAAAAAAABimQAAt4UAABjaWFlaIAAAAAAAACSgAAAPhAAAts9YWVogAAAAAAAA9tYAAQAAAADTLXBhcmEAAAAAAAQAAAACZmYAAPKnAAANWQAAE9AAAApbAAAAAAAAAABtbHVjAAAAAAAAAAEAAAAMZW5VUwAAACAAAAAcAEcAbwBvAGcAbABlACAASQBuAGMALgAgADIAMAAxADZWUDggTAcAADAvAJ0BKpAAkAA+YSyQRaQioaKsVjsIgAwJQHYDuXgHY2gz9NzPRNf/A2G3S8yPm8elz0AP6r1PHoAdL9+25HIjw22/MvdE0fJT5P/5W09CmV0bJFHw3Q5jJxagBo0wB4zgjDJzh7Zxru7BhTfWv1+BYtUZ7vAyRjoepnOrFDCvZkMuXM+w78QAk07ESXroJ3VxKkv6J1Fxjod8aVnAxnFMDK/VNhID/iYG9kMYaQqqUZEFZ0z7o6XjU63XfCGWf+W9F+FFxuzEwp0nqILhKdzKCf4fnA4O+CLaey7/pDuDbj8LdnYOhYZLzhDoahXNXEJJ8/lPOVgH87Gz/p2WWgVH7C+/JO1YL34PisFHnONKwtaJCNzI0SvELWBVvhgXc3AcdQZHeB6cuvm+PPPLs+FKcOnA0z005WEclCAO/gE3Cyc69Q3zm5O337MbWDezaIlVyn7rBRsU9EI0L9GOBoyPZso1bAHYlVzvTWTfvuZ2DFvS72Qh8f+aKsKsdD5t9MwAAP7zP2GZuYJ//hK9/vaviO6NjlCLruDJYDm6xU47D4/G41H+uOgAxOYNFlQl80M7gu6Jl7N3A1RDTi4RQTJ8c0zovFychhPtHpU5fuT4H8IeT79Cjvcicrs27WVpE0gbwojqSjYl/gKsnBDqTD/wHvDB9Mna+/a0m41Hja8PM1rukjG8JEIzU03SRRRHu2bPjUn+G7xyCArgRbtbRts1keY0AkEL4rjtdDn/CZonuKAQGpJL6kTJiIps1a+M+i+LgZl125tur/YG9O4QGZVW2bzDRnD0RPB3hONag2F6FqP+APCZCkrg2OJ5rTQjx7oGJRyogqXMFN3a3B1kMyqxtw0v9xyYACWj5301JfHUlIIXe8VtjcT4OHfx8yn++xzYzZOPN80OJeYPauo1yJEaT0NrX8CMiKuNoVPBJP59Yv+AEvt3FbDsbbX9bLna0KTnMRojIwh5VLLEV7NptNj5tcZl8zrnj84N+zNwgpUlQb9cgg8g1qGIA2Xz/fqCfc+mlDOPD8m4tpjhImek0mnUiW6es9wAgXywfoLb4xfX/tFdc91s/bTzerM3WBW3da5AQY8kwfdnCRuos2/63SAB4ZcJZvrIxf0OSctbP66rb2Plf/06+p+TeMRVgCLE5B9FGcKJ8AqRecwCUpWBSNfrZVFlZZEAWHewnVVxdSlL5RvHc0sZMpfhc+Usxfgmi8edYeYu08iT7x//uau53OKxHK3ryfP0CyT/73JghX2BmN9CiKGKt1uhdsl+J0WaSP3h9+ptOZuP5GYVwIUCPGBz7i70BdZsInL1sQlKdw5NybPdMvONLLZONN+Dw4pzYhc6rBSU7a5LfsTnX1H7hK88At0L9+/MeiQzFk4M3hRGatBzpdRz5Us/mS06pmgv6hEBlDQUm8hJIqE0ifK35zmLc+P2t9SPGyF7mR4bbRLhOVL2sy5uA4PHshKo6gG3rukSYugKdlXqSPb/LvomjV+iPtz57+sEAy4LtdjDRwNOwfcTGAxqaf+b3Yh91jHz66hZbaddh08aF4vPfhx+O+SFOO2K0Nrs7vHlfAHm8YblXB5AMo/UZHbgT6l5B9HVQMmWdvxIPsjzYdWb04HAOaN689bbTFapCJjVgzkIJFYvpm7hqXsa/MKET7nhiPtziVeevuqfy2lEuTHpeVmpQecSiNMAhQkxfwOPlMvsIQx0lyCfrNJDYXIOYj0tT/ga9kgVigjgZVgSkDCvmfrEe+gP4W7n+2G6N65bTbm6lWbXrgXfzMfqQ4lJzScubkXLFet185+wghS8s57CuOPXO6zxzci1tWTqZq+VEpFCnw+FM5B/upUhKotuWNz6xgowmvxCkIY7eK3aiHViDPwqk+TPtvigdGHcMmby9hbnYpx6jmv5OtYspQBvP/JRpa8yOImMf8qqUsKJz0w9762O5YC4ehPJRgkP3iesaS0t3ZLt2MFzdQcktRKm/A03E4lcb9WgjmAHF46hYQI3jpXsuUprnHQ1bpaC/B/+NrwNQEKsooSj/cyPdYxBhWCvUmC9wuvq6DPyzPUronYDxoTrpad/xYLP1oi0m2HtElztOhc0mrBpQxRc0woD5cQW58mF0S941LypXgaDg0zC5BEFbqez8neCToeZ+0zAu2d7FzIj3+sDPHLMzaoi87+S9ddyqNs23FmJDPqYUcKy4I0jCl3ui3j6AyjT2cxx2XjKs76Dizl+0Kzbw2UY13s4C9k6BapHPgDUtxViOW4nBwZ5DZKaHSnoLjKbKBdCCehXizIVNNzFvHA2I7khbny12IdyYp98f8bUrf4JE84/oeSdPJ7qrWHsfbQR7UIxloJJUKawsnjxhnNEHGLNli9fTW3HDLBS7+hUnMVt1gQP8Q6R2DyYNKydLzawSOhNAK06SSL/mZWqXs5NzsIKdtctIE5K04cIk0Z2rx4ynCFuBH4s+yIxc8gkjLm4Xb4Unv2XCUzdOy50l7ywja7LgAAA',
  });
})();
