# Crystal Mine

- Bu proje, "Grid-Based Action-Puzzle" türünde bir oyundur.

***

- Haritalar rastgele bir şekilde oluşturulmakta olup, 6 farklı harita biçimi (cave, rooms, stripes, islands, rings, maze) bulunmaktadır.

- Rastgele oluşturulan haritaların "ilerlemeye müsait" olup olmadığı, BFS (Breadth-First Search) algoritması ile kontrol edilmektedir.

- Mevcut haritayı değiştirmek mümkündür.

- Oyun alanı 51 x 27 kare olup, görüş alanı (viewport) ise 34 x 18 kare olacak şekilde ayarlanmıştır.

- Oyundaki tüm kristallerin alınması zorunlu olmayıp, mevcut kristallerin %70'inin alınması yeterlidir.

- Sağında veya solunda toprak bulunmayan kaya parçaları, kristaller ve bombalar üst üste duramazlar.

- Oyundaki toprağın ve metal levhaların köşesinde duran nesneler düşmezken, koyu yeşil renkteki taş parçalarının köşesinde duranlar ise düşmektedir.

- Metal levhalar bomba ile yok edilemezken, diğer nesneler ise bomba ile yok edilebilir.

- Oyunun zorluk seviyesi sabit bırakılmıştır.

- Oyunda süre sınırı bulunmamakta olup, can hakkı da sınırsızdır.

- Oyunda "otomatik save" sistemi bulunmakta olup, kayıtlar tarayıcının yerel deposunda (localStorage) tutulmaktadır. Bununla birlikte, kayıt dosyasının download ve upload edilebilmesi de mümkündür.

- Farklı oyuncuların farklı profiller ile oynayabilmeleri mümkündür.