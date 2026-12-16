"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/supabase/client";
import type { LocationData } from "@/types/location";

type LocationRow = {
    user_id: string;
    latitude: number;
    longitude: number;
    accuracy: number;
    recorded_at: string;
};

// 呼び出し側が共有を開始した場合だけ、現在地を保存する。
export function usePartnerLocation(location: LocationData | null, enabled: boolean) {
    const [partnerLocation, setPartnerLocation] = useState<LocationData | null>(null);
    const [partnerId, setPartnerId] = useState<string | null>(null);
    const [userId, setUserId] = useState<string | null>(null);
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);
    const [client] = useState(() => createClient());
    const saving = useRef<Promise<void>>(Promise.resolve());

    /* 状態の初期化は共有の開始・停止に同期する。 */
    /* eslint-disable react-hooks/set-state-in-effect */
    useEffect(() => {
        if (!enabled) {
            setPartnerLocation(null);
            setPartnerId(null);
            setUserId(null);
            setError("");
            setLoading(false);
            return;
        }
        let active = true;
        setLoading(true);
        async function findPartner() {
            try {
                const { data: { user }, error: authError } = await client.auth.getUser();
                if (authError) throw authError;
                if (!user) throw new Error("ログインしてください。");
                const { data: memberships, error: membershipError } = await client
                    .from("couple_members").select("couple_id").eq("user_id", user.id);
                if (membershipError) throw membershipError;
                if (!memberships?.length) throw new Error("グループに参加していません。");
                if (memberships.length !== 1) throw new Error("対象のグループを特定できません。");
                const { data: partner, error: partnerError } = await client
                    .from("couple_members").select("user_id")
                    .eq("couple_id", memberships[0].couple_id)
                    .neq("user_id", user.id).maybeSingle();
                if (partnerError) throw partnerError;
                if (!partner) throw new Error("パートナーがまだ参加していません。");
                if (active) { setUserId(user.id); setPartnerId(partner.user_id); setError(""); }
            } catch (err) {
                if (active) setError(err instanceof Error ? err.message : "パートナーを取得できませんでした。");
            } finally { if (active) setLoading(false); }
        }
        void findPartner();
        return () => { active = false; };
    }, [client, enabled]);
    /* eslint-enable react-hooks/set-state-in-effect */

    const refreshPartner = useCallback(async () => {
        if (!partnerId) return;
        const { data, error: readError } = await client.from("user_locations")
            .select("user_id, latitude, longitude, accuracy, recorded_at")
            .eq("user_id", partnerId).maybeSingle();
        if (readError) throw readError;
        const row = data as LocationRow | null;
        setPartnerLocation(row ? { latitude: row.latitude, longitude: row.longitude,
            accuracy: row.accuracy, recordedAt: row.recorded_at } : null);
    }, [client, partnerId]);

    useEffect(() => {
        if (!enabled || !partnerId) return;
        let active = true;
        const refresh = () => { void refreshPartner().catch(() => {
            if (active) setError("パートナーの位置を取得できませんでした。");
        }); };
        const channel = client.channel(`partner-location:${partnerId}`)
            .on("postgres_changes", { event: "*", schema: "public", table: "user_locations",
                filter: `user_id=eq.${partnerId}` }, refresh)
            .subscribe((status) => {
                if (!active) return;
                if (status === "SUBSCRIBED") refresh();
                if (status === "CHANNEL_ERROR" || status === "TIMED_OUT")
                    setError("位置情報の更新を受信できませんでした。");
            });
        refresh();
        return () => { active = false; void client.removeChannel(channel); };
    }, [client, enabled, partnerId, refreshPartner]);

    useEffect(() => {
        if (!enabled || !userId || !location?.recordedAt) return;
        const row = { user_id: userId, latitude: location.latitude, longitude: location.longitude,
            accuracy: location.accuracy, recorded_at: location.recordedAt };
        let active = true;
        saving.current = saving.current.catch(() => {}).then(async () => {
            if (!active) return;
            const { error: saveError } = await client.from("user_locations").upsert(row);
            if (saveError && active) setError("位置情報を保存できませんでした。");
        });
        return () => { active = false; };
    }, [client, enabled, userId, location]);

    return { partnerLocation, partnerId, loading, error, refreshPartner };
}
