using System.ComponentModel.DataAnnotations;
using TodoApp.Api.Data;

namespace TodoApp.Api.Contracts;

public sealed class UpdateTodoRequest : IValidatableObject
{
    [Required(AllowEmptyStrings = false)]
    [StringLength(Todo.TitleMaxLength, MinimumLength = 1)]
    public string Title { get; set; } = string.Empty;

    [Required]
    public bool? IsCompleted { get; set; }

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        return TodoTitleRules.RejectWhitespace(Title);
    }
}
