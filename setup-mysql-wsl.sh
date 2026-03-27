#!/bin/bash
# Script untuk setup MySQL user di WSL
# Jalankan dengan: sudo bash setup-mysql-wsl.sh

echo "=== Setup MySQL untuk Teman Sam'an ==="

# Fix root authentication method
mysql -e "ALTER USER 'root'@'localhost' IDENTIFIED WITH mysql_native_password BY '123';" 2>/dev/null

if [ $? -eq 0 ]; then
    echo "✓ Root user berhasil diupdate dengan password '123'"
    mysql -e "FLUSH PRIVILEGES;"
    echo "✓ Privileges di-flush"
    echo ""
    echo "=== Setup Selesai! ==="
    echo "Sekarang jalankan: node src/server.js"
else
    echo "Mencoba metode alternatif..."
    # Coba buat user baru
    mysql -e "CREATE USER IF NOT EXISTS 'saman'@'localhost' IDENTIFIED WITH mysql_native_password BY '123';"
    mysql -e "GRANT ALL PRIVILEGES ON *.* TO 'saman'@'localhost' WITH GRANT OPTION;"
    mysql -e "FLUSH PRIVILEGES;"
    
    if [ $? -eq 0 ]; then
        echo "✓ User 'saman' berhasil dibuat"
        echo ""
        echo "=== PENTING: Update file .env ==="
        echo "Ubah DB_USER=root menjadi DB_USER=saman"
        echo "Lalu jalankan: node src/server.js"
    else
        echo "✗ Gagal. Coba jalankan: sudo mysql"
        echo "  Lalu ketik manual:"
        echo "  ALTER USER 'root'@'localhost' IDENTIFIED WITH mysql_native_password BY '123';"
        echo "  FLUSH PRIVILEGES;"
        echo "  EXIT;"
    fi
fi
