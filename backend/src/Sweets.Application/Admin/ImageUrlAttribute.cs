using System.ComponentModel.DataAnnotations;

namespace Sweets.Application.Admin;

/// <summary>
/// Catalog images are either an https:// address or a path on our own site ("/brand/box.svg",
/// "assets/maamoul.jpg"). Plain http, other schemes (javascript:, data:) and protocol-relative
/// "//host" links are refused.
/// </summary>
[AttributeUsage(AttributeTargets.Property)]
public sealed class ImageUrlAttribute : ValidationAttribute
{
    public ImageUrlAttribute() : base("Use an https:// image address or a path on this site.") { }

    public override bool IsValid(object? value) => value is not string text || IsAllowed(text);

    public static bool IsAllowed(string? text)
    {
        if (string.IsNullOrWhiteSpace(text))
            return true;

        var url = text.Trim();
        if (url.Any(c => char.IsControl(c) || char.IsWhiteSpace(c)) || url.Contains('\\'))
            return false;
        if (url.StartsWith("//"))
            return false;

        if (Uri.TryCreate(url, UriKind.Absolute, out var absolute) && !url.StartsWith('/'))
            return absolute.Scheme == Uri.UriSchemeHttps && !string.IsNullOrEmpty(absolute.Host);

        // A relative path: no scheme ("javascript:x" would be absolute above; ":" here is refused too).
        var beforePath = url.Split('/', '?', '#')[0];
        return !beforePath.Contains(':');
    }
}
