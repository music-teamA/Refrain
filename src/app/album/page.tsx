"use client";
import Link from "next/link";
import Image from "next/image";
import { useState, useEffect } from "react";
import { createClient } from "@/supabase/client";
import styles from "./page.module.css";
import Footer from "@/components/Footer/page";
import CreateAlbum from "@/components/CreateAlbum/page";
import AlbumCalendar from "@/components/AlbumCalendar/page";

type Album = {
    id: string;
    name: string;
    created_at: string;
};

export default function AlbumPage() {
    const [albums, setAlbums] = useState<Album[]>([]);
    const [loading, setLoading] = useState(true);
    const [errorMessage, setErrorMessage] = useState("");
    const [hasCouple, setHasCouple] = useState(false);

    // 表示モードの管理
    const [viewMode, setViewMode] = useState<"calendar" | "album">("calendar");

    // 新しく作成したアルバムを一覧に追加
    function handleAlbumCreated(newAlbum: Album) {
        setAlbums((prevAlbums) => [
            newAlbum,
            ...prevAlbums,
        ]);
    }

    useEffect(() => {
        const supabase = createClient();

        async function loadAlbums() {
            const {
                data: { user },
                error: authError,
            } = await supabase.auth.getUser();

            if (authError || !user) {
                setErrorMessage("ログインしてください。");
                setLoading(false);
                return;
            }

            // 所属しているカップルグループを取得
            const { data: member, error: memberError } = await supabase
                .from("couple_members")
                .select("couple_id")
                .eq("user_id", user.id)
                .maybeSingle();

            if (memberError) {
                setErrorMessage("グループ情報を取得できませんでした。");
                setLoading(false);
                return;
            }

            if (!member) {
                setLoading(false);
                return;
            }

            setHasCouple(true);

            // グループに所属するアルバムを取得
            const { data, error } = await supabase
                .from("albums")
                .select("id, name, created_at")
                .eq("couple_id", member.couple_id)
                .order("created_at", { ascending: false });

            if (error) {
                console.error("アルバム取得エラー:", error.message);
                setErrorMessage("アルバムを取得できませんでした。");
            } else {
                setAlbums(data ?? []);
            }

            setLoading(false);
        }

        void loadAlbums();
    }, []);

    return (
        <main className={styles.wrap}>
            {/* ヘッダー */}
            <header className={styles.header}>
                <div className={styles.viewSwitch}>

                    {/* カレンダー表示ボタン */}
                    <button
                        type="button"
                        className={`${styles.viewButton} ${viewMode === "calendar" ? styles.active : ""
                            }`}
                        onClick={() => setViewMode("calendar")}
                        aria-label="カレンダー表示"
                        aria-pressed={viewMode === "calendar"}
                    >
                        <svg
                            width="24"
                            height="24"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.8"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        >
                            <rect x="3" y="5" width="18" height="16" rx="3" />
                            <path d="M7 3v4M17 3v4M3 10h18" />
                            <path d="M12 17.5l-3-3a1.8 1.8 0 0 1 3-1.8 1.8 1.8 0 0 1 3 1.8z" />
                        </svg>
                    </button>

                    {/* アルバム一覧表示ボタン */}
                    <button
                        type="button"
                        className={`${styles.viewButton} ${viewMode === "album" ? styles.active : ""
                            }`}
                        onClick={() => setViewMode("album")}
                        aria-label="アルバム一覧表示"
                        aria-pressed={viewMode === "album"}
                    >
                        <svg
                            width="24"
                            height="24"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.8"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        >
                            <rect x="3" y="3" width="18" height="14" rx="1" />
                            <path d="M3 21h4M10 21h4M17 21h4" />
                        </svg>
                    </button>
                </div>

                {/* 検索ボタン（機能は後から実装） */}
                <button
                    type="button"
                    className={styles.searchButton}
                    aria-label="検索（未実装）"
                    disabled
                >
                    <svg
                        width="26"
                        height="26"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                    >
                        <circle cx="10" cy="10" r="7" />
                        <path d="M15 15l6 6" />
                    </svg>
                </button>
            </header>

            {/* メインコンテンツ */}
            <div className={styles.content}>
                {loading ? (
                    <p>アルバムを読み込み中...</p>
                ) : (
                    <>
                        {errorMessage && (
                            <p role="alert">{errorMessage}</p>
                        )}

                        {!errorMessage && !hasCouple && (
                            <section>
                                <p>
                                    まずはパートナーとのグループを作成しよう！
                                </p>

                                <Link href="/couple">
                                    パートナー連携へ
                                </Link>
                            </section>
                        )}

                        {hasCouple && (
                            <>
                                {viewMode === "calendar" ? (
                                    /* カレンダー表示 */
                                    <AlbumCalendar />
                                ) : (
                                    /* アルバム一覧表示 */
                                    <section className={styles.albumSection}>

                                        <CreateAlbum
                                            onCreated={handleAlbumCreated}
                                        />

                                        {albums.length === 0 ? (
                                            <p>
                                                まだアルバムがありません。
                                                最初のアルバムを作成しよう！
                                            </p>
                                        ) : (
                                            <ul className={styles.albumList}>
                                                {albums.map((album) => (
                                                    <li key={album.id}>
                                                        <Link
                                                            href={`/album/${album.id}`}
                                                            className={styles.albumLink}
                                                        >
                                                            {album.name}
                                                        </Link>
                                                    </li>
                                                ))}
                                            </ul>
                                        )}
                                    </section>
                                )}

                                {/* 思い出投稿ボタン */}
                                <Link
                                    href="/album/new"
                                    className={styles.newAlbum}
                                    aria-label="思い出を投稿する"
                                >
                                    <Image
                                        src="/newIcon.svg"
                                        alt=""
                                        width={37}
                                        height={42}
                                    />
                                </Link>
                            </>
                        )}
                    </>
                )}
            </div>

            <Footer />
        </main>
    );
}