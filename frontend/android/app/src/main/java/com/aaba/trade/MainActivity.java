package com.aaba.trade;

import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import android.widget.Toast;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebViewClient;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        bridge.setWebViewClient(new BridgeWebViewClient(bridge) {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (uri != null) {
                    String urlStr = uri.toString();
                    String scheme = uri.getScheme();
                    if (scheme != null) {
                        String s = scheme.toLowerCase();
                        if (s.equals("upi") || s.equals("tez") || s.equals("phonepe") || s.equals("paytmmp") || s.equals("bhim")) {
                            try {
                                Intent intent = new Intent(Intent.ACTION_VIEW, uri);
                                startActivity(intent);
                                return true;
                            } catch (ActivityNotFoundException e) {
                                Toast.makeText(MainActivity.this, "No supported UPI app found", Toast.LENGTH_SHORT).show();
                                return true;
                            }
                        }
                    }
                    if (urlStr.startsWith("intent://")) {
                        try {
                            Intent intent = Intent.parseUri(urlStr, Intent.URI_INTENT_SCHEME);
                            if (intent != null) {
                                startActivity(intent);
                                return true;
                            }
                        } catch (Exception e) {
                            return true;
                        }
                    }
                }
                return super.shouldOverrideUrlLoading(view, request);
            }
        });
    }
}
