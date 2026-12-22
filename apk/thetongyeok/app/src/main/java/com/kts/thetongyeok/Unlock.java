package com.kts.thetongyeok;

import android.app.Activity;
import android.content.SharedPreferences;

import com.android.billingclient.api.AcknowledgePurchaseParams;
import com.android.billingclient.api.BillingClient;
import com.android.billingclient.api.BillingClientStateListener;
import com.android.billingclient.api.BillingFlowParams;
import com.android.billingclient.api.BillingResult;
import com.android.billingclient.api.PendingPurchasesParams;
import com.android.billingclient.api.ProductDetails;
import com.android.billingclient.api.Purchase;
import com.android.billingclient.api.PurchasesUpdatedListener;
import com.android.billingclient.api.QueryProductDetailsParams;
import com.android.billingclient.api.QueryPurchasesParams;

import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.Collections;
import java.util.Date;
import java.util.List;
import java.util.Locale;

/**
 * 좌우 분리 잠금 풀기 — 처음 쓴 날 하루 무료 체험, 그 뒤 9,900원 한 번 결제(구글 플레이 결제, 평생).
 * 플레이 콘솔에 일회성 상품 ID "split_unlock" 을 만들어야 결제가 열린다.
 * 체험 날짜는 기기(앱 저장소)에 남는다 — 앱 데이터를 지우면 다시 체험할 수 있다(알려진 한계).
 */
class Unlock implements PurchasesUpdatedListener {
    static final String PRODUCT_ID = "split_unlock";
    static final String PREF = "unlock";

    final Activity act;
    final Bridge bridge;
    final SharedPreferences prefs;
    final BillingClient billing;
    ProductDetails product;
    boolean ready = false;

    Unlock(Activity a, Bridge b) {
        act = a;
        bridge = b;
        prefs = a.getSharedPreferences(PREF, Activity.MODE_PRIVATE);
        billing = BillingClient.newBuilder(a.getApplicationContext())
                .setListener(this)
                .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
                .enableAutoServiceReconnection()
                .build();
        billing.startConnection(new BillingClientStateListener() {
            @Override public void onBillingSetupFinished(BillingResult r) {
                ready = r.getResponseCode() == BillingClient.BillingResponseCode.OK;
                if (!ready) return;
                refreshPurchases();
                loadProduct();
            }
            @Override public void onBillingServiceDisconnected() { ready = false; }
        });
    }

    static String today() {
        return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
    }

    boolean unlocked() { return prefs.getBoolean("unlocked", false); }

    /** 웹으로 주는 상태: {"unlocked":bool,"trialDay":"yyyy-MM-dd"|"" ,"today":"yyyy-MM-dd","price":"₩9,900"} */
    String state() {
        try {
            JSONObject o = new JSONObject();
            o.put("unlocked", unlocked());
            o.put("trialDay", prefs.getString("trialDay", ""));
            o.put("today", today());
            o.put("price", priceText());
            return o.toString();
        } catch (Exception e) {
            return "{\"unlocked\":false,\"trialDay\":\"\",\"today\":\"" + today() + "\",\"price\":\"9,900원\"}";
        }
    }

    /** 처음 좌우 분리를 켠 날을 적는다(이미 있으면 그대로) */
    void startTrial() {
        if (prefs.getString("trialDay", "").length() == 0) prefs.edit().putString("trialDay", today()).apply();
    }

    String priceText() {
        try {
            if (product != null && product.getOneTimePurchaseOfferDetails() != null)
                return product.getOneTimePurchaseOfferDetails().getFormattedPrice();
        } catch (Exception e) { /* 무시 */ }
        return prefs.getString("price", "9,900원");
    }

    void loadProduct() {
        QueryProductDetailsParams p = QueryProductDetailsParams.newBuilder()
                .setProductList(Collections.singletonList(QueryProductDetailsParams.Product.newBuilder()
                        .setProductId(PRODUCT_ID).setProductType(BillingClient.ProductType.INAPP).build()))
                .build();
        billing.queryProductDetailsAsync(p, (r, result) -> {
            List<ProductDetails> list = result.getProductDetailsList();
            if (list != null && !list.isEmpty()) {
                product = list.get(0);
                prefs.edit().putString("price", priceText()).apply();
                notifyWeb();
            }
        });
    }

    void refreshPurchases() {
        billing.queryPurchasesAsync(QueryPurchasesParams.newBuilder().setProductType(BillingClient.ProductType.INAPP).build(),
                (r, purchases) -> {
                    if (r.getResponseCode() != BillingClient.BillingResponseCode.OK) return;
                    boolean has = false;
                    for (Purchase p : purchases) if (handle(p)) has = true;
                    if (has != unlocked()) {               // 환불되면 다시 잠긴다
                        prefs.edit().putBoolean("unlocked", has).apply();
                        notifyWeb();
                    }
                });
    }

    /** 결제 버튼 */
    void buy() {
        if (unlocked()) { notifyWeb(); return; }
        if (!ready || product == null) {
            bridge.js("try{setStatus(document.querySelector('#talkStatus'),'<i>결제를 열 수 없습니다.</i> 구글 플레이에 로그인돼 있는지 확인하고 잠시 뒤 다시 눌러 주세요.')}catch(e){}");
            if (ready) loadProduct();
            return;
        }
        BillingFlowParams fp = BillingFlowParams.newBuilder()
                .setProductDetailsParamsList(Collections.singletonList(
                        BillingFlowParams.ProductDetailsParams.newBuilder().setProductDetails(product).build()))
                .build();
        billing.launchBillingFlow(act, fp);
    }

    @Override
    public void onPurchasesUpdated(BillingResult r, List<Purchase> purchases) {
        if (r.getResponseCode() == BillingClient.BillingResponseCode.OK && purchases != null) {
            boolean has = false;
            for (Purchase p : purchases) if (handle(p)) has = true;
            if (has) { prefs.edit().putBoolean("unlocked", true).apply(); notifyWeb(); }
        } else if (r.getResponseCode() == BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED) {
            refreshPurchases();
        }
    }

    /** 이 상품이 결제 완료면 확인(acknowledge)하고 true */
    boolean handle(Purchase p) {
        if (!p.getProducts().contains(PRODUCT_ID)) return false;
        if (p.getPurchaseState() != Purchase.PurchaseState.PURCHASED) return false;
        if (!p.isAcknowledged()) {
            billing.acknowledgePurchase(AcknowledgePurchaseParams.newBuilder().setPurchaseToken(p.getPurchaseToken()).build(), r -> { });
        }
        return true;
    }

    void notifyWeb() {
        bridge.js("window.__ktsUnlock&&window.__ktsUnlock(" + state() + ")");
    }

    void destroy() {
        try { billing.endConnection(); } catch (Exception e) { /* 무시 */ }
    }
}
