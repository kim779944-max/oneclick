package com.kts.sender.v2;

import android.content.ContentValues;
import android.content.Context;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import java.io.*;

/** 기록 CSV 저장 — Android 10+ 는 다운로드 폴더(MediaStore), 9 이하는 앱 전용 다운로드 폴더 */
public class Storage {
    public static String save(Context c, String name, byte[] bytes) throws IOException {
        if (Build.VERSION.SDK_INT >= 29) {
            ContentValues v = new ContentValues();
            v.put(MediaStore.Downloads.DISPLAY_NAME, name);
            v.put(MediaStore.Downloads.MIME_TYPE, "text/csv");
            Uri uri = c.getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
            if (uri == null) throw new IOException("insert 실패");
            try (OutputStream o = c.getContentResolver().openOutputStream(uri)) { o.write(bytes); }
            return "다운로드/" + name;
        }
        File dir = c.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
        if (dir != null && !dir.exists()) dir.mkdirs();
        File f = new File(dir, name);
        try (FileOutputStream o = new FileOutputStream(f)) { o.write(bytes); }
        return f.getAbsolutePath();
    }
}
