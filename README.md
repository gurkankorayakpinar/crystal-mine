# Crystal Mine

- Bu proje, "Grid-Based Action-Puzzle" türünde bir oyundur.

***

- Haritalar rastgele bir şekilde oluşturulmakta olup, 6 farklı harita biçimi (cave, rooms, stripes, islands, rings, maze) mevcuttur.

- Rastgele oluşturulan haritalarda hem tüm kristallere hem de kapıya ulaşmanın mümkün olup olmadığı, BFS (Breadth-First Search) algoritması ile kontrol edilmektedir.

- Karakter öldüğünde veya oyun kapandığında, harita değişmektedir.

- Oyun alanı 51 x 27 kare olup, görüş alanı (viewport) ise 34 x 18 kareden ibarettir.

- Sayaçtaki kristal sayısının en az %80'ine ulaşılması hâlinde kapı açılmaktadır. (Küsuratlar yukarı yuvarlanır. Mesela sayaçta 24 kristal varsa, 21 kristal alınması hâlinde kapı açılır.)

- Kristallerin patlaması durumunda sayaç değişir ve %80 limit de aşağı çekilir. Ancak, kristallerin yarısından fazlasının patlaması hâlinde karakter ölür. (Tek sayılarda küsurat yukarı yuvarlanır. Mesela 25 kristal ile başlanan oyunda, karakterin aldıkları da dâhil olmak üzere haritada en az 13 kristal olmalıdır. Yani, en fazla 12 kristal patlayabilir, eğer 13. kristal de patlarsa karakter ölür. 30 kristal ile başlanan bir oyunda ise, 15 kristalin patlaması durumunda oyun devam ederken, 16. kristal patladığında karakter ölür.) Ayrıca, kapının açılması için alınması gereken kristal sayısı da başlangıçtaki kristal sayısının %50'sinden az olamaz. (Mesela 30 kristal ile başlanan bir oyunda 15 kristal kaldığında oyun devam ediyor olmakla birlikte, kapının açılması için gereken kristal sayısı 12 değil, yine 15 olacaktır. Tek sayılarda ise yine yukarı yuvarlanır. 25 kristal ile başlanan bir oyunda, kapının açılması için alınması gereken kristal sayısı en az 13 olacaktır.)

- Sağında veya solunda toprak bulunmayan kaya parçaları, kristaller ve bombalar üst üste duramazlar.

- Space ve ok tuşları birlikte kullanılarak karakterin etrafındaki toprak veya kristaller alınabilir.

- Karakterin sağından veya solundan düşen kristaller "space" ve "ok tuşları" birlikte kullanılarak alınabilir. Ayrıca, karakterin üstüne düşen kristaller de otomatik olarak alınabilmektedir.

- Oyundaki toprağın ve metal levhaların köşesinde duran nesneler düşmezken, koyu yeşil renkteki taş parçalarının köşesinde duranlar ise düşmektedir.

- Metal levhalar bomba ile yok edilemezken, diğer nesneler ise bomba ile yok edilebilir.

- Oyunun zorluk seviyesi sabit bırakılmıştır.

- Oyunda süre sınırı bulunmamakta olup, can hakkı da sınırsızdır.

- Oyunda "otomatik save" sistemi bulunmakta olup, kayıtlar tarayıcının yerel deposunda (localStorage) tutulmakla birlikte kayıt dosyasının download ve upload edilebilmesi de mümkündür.

- Farklı oyuncuların farklı profiller ile oynayabilmeleri mümkündür.