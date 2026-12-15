"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { createClient } from "@/supabase/client";
import styles from "./page.module.css";

type DailyMemoriesProps = {
    year: number;
    month: number;
    day: number;
};

type MemoryPost = {
    id: string;
    album_id: string;
    user_id: string;
    message: string;
    image_path: string | null;
    created_at: string;
};

type DisplayPost = MemoryPost & {
    albumName: string;
    photoUrls: string[];
};

export default function DailyMemories({
    year,
    month,
    day,
}: DailyMemoriesProps) {

    const [posts, setPosts] = useState<DisplayPost[]>([]);
    const [userId, setUserId] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const [errorMessage, setErrorMessage] = useState("");

    useEffect(() => {
        let cancelled = false;

        async function loadMemories() {
            setLoading(true);
            setPosts([]);
            setErrorMessage("");

            const supabase = createClient();

            try {
                // ① ログインユーザーを取得
                const {
                    data: { user },
                    error: authError,
                } = await supabase.auth.getUser();

                if (authError || !user) {
                    throw new Error("ログインしてください。");
                }

                if (cancelled) return;

                setUserId(user.id);

                // ② 所属するカップルを取得
                const { data: member, error: memberError } =
                    await supabase
                        .from("couple_members")
                        .select("couple_id")
                        .eq("user_id", user.id)
                        .maybeSingle();

                if (memberError || !member) {
                    throw new Error(
                        "カップル情報を取得できませんでした。"
                    );
                }

                // ③ 選択された日の開始・終了時刻を生成
                // 日本時間の0時をUTCに変換
                const startDate = new Date(
                    Date.UTC(year, month - 1, day, -9)
                );

                const endDate = new Date(
                    Date.UTC(year, month - 1, day + 1, -9)
                );

                // ④ 選択された日の投稿を取得
                const { data: memories, error: memoriesError } =
                    await supabase
                        .from("album_posts")
                        .select(
                            "id, album_id, user_id, message, image_path, created_at"
                        )
                        .eq("couple_id", member.couple_id)
                        .gte("created_at", startDate.toISOString())
                        .lt("created_at", endDate.toISOString())
                        .order("created_at", { ascending: false });

                if (memoriesError) {
                    throw memoriesError;
                }

                // ⑤ 各投稿のアルバム名・写真を取得
                const displayPosts: DisplayPost[] = await Promise.all(
                    (memories ?? []).map(async (post) => {

                        const photoUrls: string[] = [];

                        // アルバム名を取得
                        const { data: album, error: albumError } =
                            await supabase
                                .from("albums")
                                .select("name")
                                .eq("id", post.album_id)
                                .maybeSingle();

                        if (albumError) {
                            throw albumError;
                        }

                        // 旧仕様の写真を取得
                        if (post.image_path) {
                            const { data: signedData, error: signedError } =
                                await supabase.storage
                                    .from("album-photos")
                                    .createSignedUrl(post.image_path, 3600);

                            if (signedError) {
                                throw signedError;
                            }

                            if (signedData) {
                                photoUrls.push(signedData.signedUrl);
                            }
                        }

                        // 投稿に紐づく写真IDを取得
                        const {
                            data: postPhotos,
                            error: postPhotosError,
                        } = await supabase
                            .from("album_post_photos")
                            .select("photo_id, sort_order")
                            .eq("post_id", post.id)
                            .order("sort_order", { ascending: true });

                        if (postPhotosError) {
                            throw postPhotosError;
                        }

                        if (postPhotos && postPhotos.length > 0) {

                            const photoIds = postPhotos.map(
                                (item) => item.photo_id
                            );

                            // 写真の保存先を取得
                            const {
                                data: photos,
                                error: photosError,
                            } = await supabase
                                .from("photo")
                                .select("id, storage_path")
                                .in("id", photoIds);

                            if (photosError) {
                                throw photosError;
                            }

                            const photoMap = new Map(
                                (photos ?? []).map((photo) => [
                                    photo.id,
                                    photo.storage_path,
                                ])
                            );

                            // 選択された順番で写真URLを生成
                            for (const item of postPhotos) {
                                const storagePath = photoMap.get(
                                    item.photo_id
                                );

                                if (!storagePath) continue;

                                const { data: urlData } =
                                    supabase.storage
                                        .from("photos")
                                        .getPublicUrl(storagePath);

                                photoUrls.push(urlData.publicUrl);
                            }
                        }

                        return {
                            ...post,
                            albumName: album?.name ?? "アルバム",
                            photoUrls,
                        };
                    })
                );

                if (!cancelled) {
                    setPosts(displayPosts);
                }

            } catch (error) {
                console.error("思い出取得エラー:", error);

                if (!cancelled) {
                    setErrorMessage(
                        "思い出を取得できませんでした。"
                    );
                }

            } finally {
                if (!cancelled) {
                    setLoading(false);
                }
            }
        }

        void loadMemories();

        return () => {
            cancelled = true;
        };

    }, [year, month, day]);

    return (
        <section className={styles.memories}>

            <h2 className={styles.title}>
                {month}月{day}日の思い出
            </h2>

            {loading ? (
                <p className={styles.status}>
                    思い出を読み込み中...
                </p>
            ) : errorMessage ? (
                <p className={styles.status} role="alert">
                    {errorMessage}
                </p>
            ) : posts.length === 0 ? (
                <p className={styles.status}>
                    この日の思い出はありません。
                </p>
            ) : (
                <ul className={styles.postList}>
                    {posts.map((post) => (
                        <li
                            key={post.id}
                            className={styles.card}
                        >
                            {/* ユーザーアイコン */}
                            <div className={styles.iconWrap}>
                                <div className={styles.icon}></div>
                            </div>

                            <hr className={styles.divider} />

                            <div className={styles.postContent}>

                                {/* アルバム名 */}
                                <div className={styles.nameWrap}>
                                    <Link
                                        href={`/album/${post.album_id}`}
                                        className={styles.albumName}
                                    >
                                        {post.albumName}
                                    </Link>
                                </div>

                                {/* メッセージ */}
                                {post.message && (
                                    <p className={styles.postMessage}>
                                        {post.message}
                                    </p>
                                )}

                                {/* 写真一覧 */}
                                {post.photoUrls.length > 0 && (
                                    <div className={styles.photoWrap}>
                                        {post.photoUrls.map(
                                            (url, index) => (
                                                <Image
                                                    key={`${post.id}-${index}`}
                                                    src={url}
                                                    alt={`思い出の写真 ${index + 1}`}
                                                    width={80}
                                                    height={80}
                                                    unoptimized
                                                    className={styles.photo}
                                                />
                                            )
                                        )}
                                    </div>
                                )}

                                {/* 投稿者 */}
                                <p className={styles.postAuthor}>
                                    {post.user_id === userId
                                        ? "あなたの投稿"
                                        : "パートナーの投稿"}
                                </p>
                            </div>
                        </li>
                    ))}
                </ul>
            )}
        </section>
    );
}