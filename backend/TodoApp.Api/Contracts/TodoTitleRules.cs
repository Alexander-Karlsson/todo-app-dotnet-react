using System.ComponentModel.DataAnnotations;

namespace TodoApp.Api.Contracts;

internal static class TodoTitleRules
{
    public static IEnumerable<ValidationResult> RejectWhitespace(string title)
    {
        if (title.Length > 0 && string.IsNullOrWhiteSpace(title))
        {
            yield return new ValidationResult("The Title field is required.", ["Title"]);
        }
    }
}
