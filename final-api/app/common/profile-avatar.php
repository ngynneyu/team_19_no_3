<?php
declare(strict_types=1);

require_once __DIR__ . '/upload.php';
require_once __DIR__ . '/../model/profile.php';

// Keep pending filenames outside web/avatar and separate installations sharing a temp directory.
function profile_cleanup_dir(): string
{
    return avatar_temp_dir() . '/cleanup-' . hash('sha256', avatar_storage_dir());
}

function profile_cleanup_marker(string $filename): string
{
    return profile_cleanup_dir() . '/' . $filename . '.pending';
}

enum ProfileAvatarCleanup
{
    case Done;
    case Queued;
    case Failed;
}

// Cleanup cannot change the outcome of a committed write or hide a rollback error.
// Always recheck all owners, including the writer, before trying to unlink.
function cleanup_profile_avatar(ProfileModel $model, string $filename): ProfileAvatarCleanup
{
    if (!is_safe_avatar_filename($filename)) {
        return ProfileAvatarCleanup::Done;
    }
    $marker = profile_cleanup_marker($filename);
    try {
        if ($model->isAvatarReferenced($filename) || delete_avatar_file($filename)) {
            if (is_file($marker)) {
                @unlink($marker);
            }
            return ProfileAvatarCleanup::Done;
        }
    } catch (Throwable $error) {
        error_log('Avatar reference check deferred, ref=' . hash('sha256', $filename));
    }
    return queue_profile_avatar_cleanup($filename);
}

function queue_profile_avatar_cleanup(string $filename): ProfileAvatarCleanup
{
    if (!is_safe_avatar_filename($filename)) {
        return ProfileAvatarCleanup::Done;
    }
    $marker = profile_cleanup_marker($filename);
    $dir = dirname($marker);
    if ((!is_dir($dir) && !@mkdir($dir, 0700, true) && !is_dir($dir)) || !@touch($marker)) {
        error_log('Cannot queue avatar cleanup, ref=' . hash('sha256', $filename));
        return ProfileAvatarCleanup::Failed;
    }
    return ProfileAvatarCleanup::Queued;
}

function retry_profile_avatar_cleanup(ProfileModel $model): void
{
    $dir = profile_cleanup_dir();
    if (!is_dir($dir)) {
        return;
    }
    // Bound extra queries per request, rotating past files that are still in use.
    $markers = glob($dir . '/*.pending', GLOB_NOSORT) ?: [];
    shuffle($markers);
    foreach (array_slice($markers, 0, 5) as $marker) {
        cleanup_profile_avatar($model, basename($marker, '.pending'));
    }
}
