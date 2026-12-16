"use client";

import { useState } from "react";
import Link from "next/link";
import Footer from "@/components/Footer/page";
import { useGeolocation } from "@/hooks/useGeolocation";
import { usePartnerLocation } from "@/hooks/usePartnerLocation";
import { calculateDistance } from "@/lib/location/calculateDistance";
import type { LocationData } from "@/types/location";
import styles from "./page.module.css";

function LocationDetails({ location }: { location: LocationData }) {
  return (
    <dl>
      <dt>緯度</dt><dd>{location.latitude.toFixed(6)}</dd>
      <dt>経度</dt><dd>{location.longitude.toFixed(6)}</dd>
      <dt>位置情報の精度</dt><dd>約 {location.accuracy.toFixed(0)} m</dd>
      <dt>取得時刻</dt>
      <dd>{location.recordedAt ? new Date(location.recordedAt).toLocaleString("ja-JP") : "不明"}</dd>
    </dl>
  );
}

export default function Home() {
  const [sharing, setSharing] = useState(false);
  const { location, error, isWatching, startWatching, stopWatching } = useGeolocation();
  const { partnerLocation, partnerId, loading, error: partnerError } = usePartnerLocation(
    isWatching && !error ? location : null,
    sharing && isWatching && !error
  );
  const distance = location && partnerLocation
    ? calculateDistance(location, partnerLocation)
    : null;

  function stopLocation() {
    setSharing(false);
    stopWatching();
  }

  return (
    <main className={styles.page}>
      <h1>位置情報の動作確認</h1>
      <section>
        <h2>自分の位置</h2>
        <button type="button" onClick={startWatching} disabled={isWatching}>
          位置情報の取得を開始
        </button>{" "}
        <button type="button" onClick={stopLocation} disabled={!isWatching}>
          取得と共有を停止
        </button>
        <p>{isWatching ? "位置情報を取得中" : "位置情報の取得は停止中"}</p>
        {error && <p role="alert">{error}</p>}
        {isWatching && location ? <LocationDetails location={location} /> : <p>位置情報はまだ取得されていません。</p>}
      </section>

      <section>
        <h2>パートナーとの共有</h2>
        <p>共有を開始すると、取得した位置情報を Supabase に保存します。</p>
        <button type="button" onClick={() => setSharing(true)} disabled={sharing || !isWatching || !location || !!error}>
          位置情報の共有を開始
        </button>{" "}
        <button type="button" onClick={() => setSharing(false)} disabled={!sharing}>
          共有を停止
        </button>
        <p>停止後も、最後に保存した位置情報はデータベースに残ります。</p>
        {!sharing && <p>共有は停止中です。</p>}
        {sharing && error && <p>位置情報を取得できないため、共有を停止しています。</p>}
        {sharing && !error && loading && <p>パートナーを確認中です...</p>}
        {sharing && !error && partnerId && <p>パートナーが見つかりました。</p>}
        {sharing && !error && partnerError && <p role="alert">{partnerError}</p>}
        {sharing && !error && partnerLocation ? (
          <>
            <h3>パートナーの最後の位置</h3>
            <LocationDetails location={partnerLocation} />
            {distance !== null && <p>最後に取得した位置同士の距離：約 {distance.toFixed(1)} m</p>}
            <p>更新時刻と精度を確認してください。古い位置の場合もあります。</p>
          </>
        ) : sharing && !error && partnerId && !partnerError ? (
          <p>パートナーの位置をまだ取得できていません。</p>
        ) : null}
      </section>

      <Link href="/camera">カメラ</Link>
      <Footer />
    </main>
  );
}
