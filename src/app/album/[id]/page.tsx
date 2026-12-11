"use client";
import styles from "./page.module.css";
import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { createClient } from "@/supabase/client";
import Footer from "@/components/Footer/page";
import styles from "./page.module.css";

type Album = {
    id: string;
    name: string;
    couple_id: string;
};

type AlbumPost = {
    id: string;
    user_id: string;
    message: string;
    image_path: string | null;
    created_at: string;
};

type DisplayPost = AlbumPost & {
    imageUrl: string | null;
    photoUrls: string[];
};

export default function AlbumDetailPage() {
    const params = useParams<{ id: string }>();
    const albumId = params.id;

    const [album, setAlbum] = useState<Album | null>(null);
    const [posts, setPosts] = useState<DisplayPost[]>([]);
    const [userId, setUserId] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const [message, setMessage] = useState("");

    const loadPosts = useCallback(async () => {
        const supabase = createClient();

        // ① アルバム内の投稿を取得
        const { data, error } = await supabase
            .from("album_posts")
            .select("id, user_id, message, image_path, created_at")
            .eq("album_id", albumId)
            .order("created_at", { ascending: false });

        if (error) {
            console.error("投稿取得エラー:", error.message);
            setMessage(`投稿を取得できませんでした: ${error.message}`);
            return;
        }

        // ② 各投稿に紐づく写真を取得
        const displayPosts: DisplayPost[] = await Promise.all(
            (data ?? []).map(async (post) => {
                let imageUrl: string | null = null;
                const photoUrls: string[] = [];

                // 以前の投稿（album-photos）に対応
                if (post.image_path) {
                    const { data: signedData, error: signedError } =
                        await supabase.storage
                            .from("album-photos")
                            .createSignedUrl(post.image_path, 3600);

                    if (signedError) {
                        console.error(
                            "旧写真URL取得エラー:",
                            signedError.message
                        );
                    } else {
                        imageUrl = signedData.signedUrl;
                    }
                }

                // 新しい投稿に紐づく写真IDを取得
                const { data: postPhotos, error: postPhotosError } =
                    await supabase
                        .from("album_post_photos")
                        .select("photo_id, sort_order")
                        .eq("post_id", post.id)
                        .order("sort_order", { ascending: true });

                if (postPhotosError) {
                    console.error(
                        "投稿写真取得エラー:",
                        postPhotosError.message
                    );
                }

                if (postPhotos && postPhotos.length > 0) {
                    const photoIds = postPhotos.map(
                        (item) => item.photo_id
                    );

                    // photoテーブルから保存先を取得
                    const { data: photos, error: photosError } =
                        await supabase
                            .from("photo")
                            .select("id, storage_path")
                            .in("id", photoIds);

                    if (photosError) {
                        console.error(
                            "写真情報取得エラー:",
                            photosError.message
                        );
                    }

                    // 写真IDと保存先を対応させる
                    const photoMap = new Map(
                        (photos ?? []).map((photo) => [
                            photo.id,
                            photo.storage_path,
                        ])
                    );

                    // 選択した順番でURLを作成
                    for (const item of postPhotos) {
                        const storagePath = photoMap.get(item.photo_id);
                        if (!storagePath) continue;
                        const { data: urlData } = supabase.storage
                            .from("photos")
                            .getPublicUrl(storagePath);
                        photoUrls.push(urlData.publicUrl);
                    }
                }

                return {
                    ...post,
                    imageUrl,
                    photoUrls,
                };
            })
        );
        setPosts(displayPosts);
    }, [albumId]);

    // アルバム情報を取得
    useEffect(() => {
        let cancelled = false;

        async function loadAlbum() {
            setLoading(true);
            setAlbum(null);
            setPosts([]);
            setMessage("");

            const supabase = createClient();

            const {
                data: { user },
                error: authError,
            } = await supabase.auth.getUser();

            if (cancelled) return;

            if (authError || !user) {
                setMessage("ログインしてください。");
                setLoading(false);
                return;
            }

            setUserId(user.id);

            const { data, error } = await supabase
                .from("albums")
                .select("id, name, couple_id")
                .eq("id", albumId)
                .maybeSingle();

            if (cancelled) return;

            if (error || !data) {
                setMessage(
                    "アルバムが見つからないか、閲覧権限がありません。"
                );
                setLoading(false);
                return;
            }

            setAlbum(data);
            await loadPosts();

            if (!cancelled) {
                setLoading(false);
            }
        }

        void loadAlbum();

        return () => {
            cancelled = true;
        };
    }, [albumId, loadPosts]);

    return (
        <main>
            {loading ? (
                <p>アルバムを読み込み中...</p>
            ) : (
                <>
                    {album && (
                        <>

                            <h1>{album.name}</h1>

                            <hr />

                            <h1 className={styles.title}>{album.name}</h1>
                            <section>
                                {posts.length === 0 ? (
                                    <p>
                                        まだ投稿はありません。
                                        最初の思い出を投稿しよう！
                                    </p>
                                ) : (
                                    <ul>
                                        {posts.map((post) => (

                                            <li key={post.id}>
                                                {/* 投稿日時 */}
                                                <p>
                                                    {new Date(
                                                        post.created_at
                                                    ).toLocaleString("ja-JP")}
                                                </p>

                                                {/* メッセージ */}
                                                {post.message && (
                                                    <p className={styles.postMessage}>
                                                        {post.message}
                                                    </p>
                                                )}

                                                {/* 以前の投稿写真 */}
                                                {post.imageUrl && (
                                                    <Image
                                                        src={post.imageUrl}
                                                        alt="アルバムの写真"
                                                        width={400}
                                                        height={300}
                                                        unoptimized
                                                        className={styles.oldPhoto}
                                                    />
                                                )}

                                                {/* 投稿写真一覧 */}
                                                {post.photoUrls.length > 0 && (
                                                    <div className={styles.photoGrid}>
                                                        {post.photoUrls.map((url, index) => (
                                                            <Image
                                                                key={`${post.id}-${index}`}
                                                                src={url}
                                                                alt={`アルバムの写真 ${index + 1}`}
                                                                width={200}
                                                                height={200}
                                                                unoptimized
                                                                className={styles.photo}
                                                            />
                                                        ))}
                                                    </div>
                                                )}

                                                {/* 投稿者 */}
                                                <p>
                                                    {post.user_id === userId
                                                        ? "あなたの投稿"
                                                        : "パートナーの投稿"}
                                                </p>

                                                <hr />
                                            <li key={post.id} className={styles.cade}>
                                                <div>
                                                    <div className={styles.icon}></div>
                                                </div>
                                                <hr className={styles.divider} />
                                                <div>
                                                    <div className={styles.nameWrap}>
                                                        <h2>{album.name}</h2>
                                                        <p>
                                                            {new Date(
                                                                post.created_at
                                                            ).toLocaleDateString("ja-JP")}
                                                        </p>
                                                    </div>
                                                    {post.message && (
                                                        <p>{post.message}</p>
                                                    )}

                                                    {post.imageUrl && (
                                                        <Image
                                                            src={post.imageUrl}
                                                            alt="アルバムの写真"
                                                            width={80}
                                                            height={80}
                                                            unoptimized
                                                            style={{
                                                                display: "block",
                                                                width: "100%",
                                                                maxWidth: "80px",
                                                                height: "auto",
                                                                borderRadius: "8px",
                                                            }}
                                                        />
                                                    )}

                                                    {post.photoUrls.length > 0 && (
                                                        <div
                                                            style={{
                                                            }}
                                                            className={styles.photoWrap}
                                                        >
                                                            {post.photoUrls.map((url, index) => (
                                                                <Image
                                                                    key={`${post.id}-${index}`}
                                                                    src={url}
                                                                    alt={`アルバムの写真 ${index + 1}`}
                                                                    className={styles.photo}
                                                                    width={80}
                                                                    height={80}
                                                                    unoptimized
                                                                />
                                                            ))}
                                                        </div>
                                                    )}
                                                    {/* <p>
                                                        {post.user_id === userId
                                                            ? "あなたの投稿"
                                                            : "パートナーの投稿"}
                                                    </p> */}
                                                </div>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </section>
                        </>
                    )}
                </>
            )}
            {message && <p role="status">{message}</p>}

            <Footer />
        </main>
    );
}