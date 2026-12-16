"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { LocationData } from "@/types/location";

export function useGeolocation() {
    const [location, setLocation] = useState<LocationData | null>(null);
    const [error, setError] = useState("");
    const [isWatching, setIsWatching] = useState(false);

  // 位置監視を停止するときに使うID
    const watchIdRef = useRef<number | null>(null);

    const stopWatching = useCallback(() => {
    if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
    }

    setIsWatching(false);
    setLocation(null);
    setError("");
    }, []);

    const startWatching = useCallback(() => {
        if (!navigator.geolocation) {
            setError("このブラウザは位置情報に対応していません。");
            return;
        }

    // 二重に監視を開始しない
    if (watchIdRef.current !== null) {
        return;
    }

    setError("");
    setIsWatching(true);

    watchIdRef.current = navigator.geolocation.watchPosition(
        (position) => {
            setLocation({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            accuracy: position.coords.accuracy,
            recordedAt: new Date(position.timestamp).toISOString(),
        });

    setError("");
        },
        (positionError) => {
            setError("位置情報を取得できませんでした。");
            console.error(positionError);
        },
        {
            enableHighAccuracy: true,
            timeout: 10000,
            maximumAge: 0,
        }
        );
    }, []);

  // このフックを使う画面が閉じられたら監視を解除
    useEffect(() => {
        return () => {
        if (watchIdRef.current !== null) {
            navigator.geolocation.clearWatch(watchIdRef.current);
            watchIdRef.current = null;
        }
        };
    }, []);

    return {
        location,
        error,
        isWatching,
        startWatching,
        stopWatching,
        getLocation: startWatching,
    };
}