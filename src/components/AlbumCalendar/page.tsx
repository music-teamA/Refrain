"use client";
import { useState, useEffect } from "react";
import { createClient } from "@/supabase/client";
import DailyMemories from "@/components/DailyMemories/page";
import styles from "./page.module.css";

export default function AlbumCalendar() {
    const today = new Date();

    const [year, setYear] = useState(today.getFullYear());
    const [month, setMonth] = useState(today.getMonth());
    const [selectedDay, setSelectedDay] = useState<number | null>(null);
    const [memoryDates, setMemoryDates] = useState<string[]>([]);

    useEffect(() => {
        const supabase = createClient();

        async function loadMemoryDates() {
            // ログインユーザーを取得
            const {
                data: { user },
                error: authError,
            } = await supabase.auth.getUser();

            if (authError || !user) return;

            // 所属するカップルを取得
            const { data: member, error: memberError } = await supabase
                .from("couple_members")
                .select("couple_id")
                .eq("user_id", user.id)
                .maybeSingle();

            if (memberError || !member) return;

            // カップルの投稿日時を取得
            const { data: posts, error } = await supabase
                .from("album_posts")
                .select("created_at")
                .eq("couple_id", member.couple_id);

            if (error) {
                console.error("投稿日取得エラー:", error.message);
                return;
            }

            // 投稿日時を日付に変換
            const dates = (posts ?? []).map((post) => {
                return new Date(post.created_at).toLocaleDateString("sv-SE", {
                    timeZone: "Asia/Tokyo",
                });
            });

            // 重複する日付を削除
            setMemoryDates([...new Set(dates)]);
        }

        void loadMemoryDates();
    }, []);

    const weekdays = ["日", "月", "火", "水", "木", "金", "土"];

    // 月初の曜日を取得
    const firstDay = new Date(year, month, 1).getDay();

    // 月末の日付を取得
    const lastDate = new Date(year, month + 1, 0).getDate();

    // カレンダーの日付を生成
    const days: (number | null)[] = [];

    // 月初までの空白を追加
    for (let i = 0; i < firstDay; i++) {
        days.push(null);
    }

    // 1日から月末まで追加
    for (let i = 1; i <= lastDate; i++) {
        days.push(i);
    }

    // 前月へ移動
    function prevMonth() {
        if (month === 0) {
            setYear(year - 1);
            setMonth(11);
        } else {
            setMonth(month - 1);
        }

        setSelectedDay(null);
    }

    function hasMemory(day: number) {
        const date = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

        return memoryDates.includes(date);
    }

    // 翌月へ移動
    function nextMonth() {
        if (month === 11) {
            setYear(year + 1);
            setMonth(0);
        } else {
            setMonth(month + 1);
        }

        setSelectedDay(null);
    }

    return (
        <section className={styles.calendar}>

            {/* 年月・切り替えボタン */}
            <div className={styles.header}>
                <h2 className={styles.title}>
                    {year}年{month + 1}月
                </h2>

                <div className={styles.controls}>
                    <button
                        type="button"
                        onClick={prevMonth}
                        aria-label="前月"
                    >
                        〈
                    </button>

                    <button
                        type="button"
                        onClick={nextMonth}
                        aria-label="翌月"
                    >
                        〉
                    </button>
                </div>
            </div>

            {/* 曜日 */}
            <div className={styles.weekdays}>
                {weekdays.map((day) => (
                    <span key={day}>{day}</span>
                ))}
            </div>

            {/* 日付 */}
            <div className={styles.days}>
                {days.map((day, index) =>
                    day === null ? (
                        <div
                            key={`empty-${index}`}
                            className={styles.empty}
                        />
                    ) : (
                        <button
                            key={day}
                            type="button"
                            className={`${styles.day} ${selectedDay === day
                                ? styles.selected
                                : ""
                                }`}
                            onClick={() => setSelectedDay(day)}
                            aria-pressed={selectedDay === day}
                        >
                            {hasMemory(day) && (
                                <svg
                                    className={styles.heart}
                                    viewBox="0 0 24 24"
                                    aria-hidden="true"
                                >
                                    <path d="M12 21S2 15 2 8.5C2 2.5 9 1 12 6C15 1 22 2.5 22 8.5C22 15 12 21 12 21Z" />
                                </svg>
                            )}

                            <span className={styles.dayNumber}>
                                {day}
                            </span>
                        </button>
                    )
                )}
            </div>

            {/* 選択された日付の思い出 */}
            {selectedDay !== null && (
                <DailyMemories
                    key={`${year}-${month}-${selectedDay}`}
                    year={year}
                    month={month + 1}
                    day={selectedDay}
                />
            )}
        </section>
    );
}